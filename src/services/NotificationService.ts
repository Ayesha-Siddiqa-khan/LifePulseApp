import Constants from 'expo-constants';
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import { addDays, differenceInSeconds, parseISO } from 'date-fns';

import { Goal, LifePulseState, Subscription, UtilityBill } from '@/types';

const CHANNEL_ID = 'lifepulse-reminders';
const MAX_REMINDERS = 30;
const isExpoGo = Constants.appOwnership === 'expo';

type NotificationsModule = typeof import('expo-notifications');
let notificationsModule: NotificationsModule | null = null;

async function getNotificationsModule(): Promise<NotificationsModule | null> {
  if (isExpoGo) return null;
  if (!notificationsModule) {
    const mod = await import('expo-notifications');
    mod.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    notificationsModule = mod;
  }
  return notificationsModule;
}

export async function initializeNotifications() {
  if (isExpoGo) {
    console.warn('Notifications are disabled in Expo Go. Use a dev build to test reminders.');
    return false;
  }
  const Notifications = await getNotificationsModule();
  if (!Notifications) return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'LifePulse reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  if (!Device.isDevice) {
    return false;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  return finalStatus === 'granted';
}

export async function scheduleReminders(state: LifePulseState) {
  if (isExpoGo || !Device.isDevice) return;
  const Notifications = await getNotificationsModule();
  if (!Notifications) return;

  await Notifications.cancelAllScheduledNotificationsAsync();

  const now = new Date();
  const reminders = [
    ...state.goals
      .filter((goal) => !goal.completed && goal.due_date)
      .map((goal) => buildGoalReminder(goal!, now))
      .filter(Boolean),
    ...state.utilityBills
      .filter((bill) => bill.status !== 'paid')
      .flatMap((bill) => buildBillReminders(bill, now)),
    ...state.subscriptions
      .filter((sub) => sub.status === 'active')
      .flatMap((sub) => buildSubscriptionReminders(sub, now)),
  ].filter((item): item is ReminderPayload => Boolean(item));

  const sorted = reminders.sort((a, b) => a.triggerSeconds - b.triggerSeconds).slice(0, MAX_REMINDERS);
  for (const reminder of sorted) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: reminder.title,
        body: reminder.body,
        sound: 'default',
      },
      trigger: {
        seconds: reminder.triggerSeconds,
        channelId: CHANNEL_ID,
      },
    });
  }
}

interface ReminderPayload {
  title: string;
  body: string;
  triggerSeconds: number;
}

const MIN_DELAY_SECONDS = 60 * 15;

function buildGoalReminder(goal: Goal, now: Date): ReminderPayload | null {
  if (!goal.due_date) return null;
  const due = shiftToMorning(goal.due_date);
  const seconds = safeDifference(now, due);
  if (!seconds) return null;
  return {
    title: `Goal due: ${goal.title}`,
    body: goal.category ? `Category: ${goal.category}` : 'Tap to review in LifePulse.',
    triggerSeconds: seconds,
  };
}

function buildBillReminders(bill: UtilityBill, now: Date): ReminderPayload[] {
  const due = shiftToMorning(bill.due_date);
  const targets = [
    { at: addDays(due, -2), label: '2 days before' },
    { at: addDays(due, -1), label: '1 day before' },
    { at: due, label: 'Due today' },
  ];
  return targets
    .map((target) =>
      buildReminder(
        `${bill.type} bill due soon`,
        `${target.label}: Rs ${bill.amount} due ${bill.due_date}.`,
        target.at,
        now,
      ),
    )
    .filter((r): r is ReminderPayload => Boolean(r));
}

function buildSubscriptionReminders(sub: Subscription, now: Date): ReminderPayload[] {
  const due = shiftToMorning(sub.next_renewal_date);
  const targets = [
    { at: addDays(due, -2), label: '2 days before' },
    { at: addDays(due, -1), label: '1 day before' },
    { at: due, label: 'Renews today' },
  ];
  return targets
    .map((target) =>
      buildReminder(
        `${sub.name} renews soon`,
        `${target.label}: ${sub.cycle.toLowerCase()} plan renews on ${sub.next_renewal_date}.`,
        target.at,
        now,
      ),
    )
    .filter((r): r is ReminderPayload => Boolean(r));
}

function shiftToMorning(dateValue: string) {
  const parsed = parseISO(dateValue);
  parsed.setHours(9, 0, 0, 0);
  return parsed;
}

function buildReminder(
  title: string,
  body: string,
  targetDate: Date,
  now: Date,
  _label?: string,
): ReminderPayload | null {
  const seconds = safeDifference(now, targetDate);
  if (!seconds) return null;
  return { title, body, triggerSeconds: seconds };
}

function safeDifference(now: Date, future: Date) {
  const seconds = differenceInSeconds(future, now);
  if (seconds <= 0) return null;
  return Math.max(seconds, MIN_DELAY_SECONDS);
}
