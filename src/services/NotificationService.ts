import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { differenceInSeconds, parseISO } from 'date-fns';

import { Goal, LifePulseState, Subscription, UtilityBill } from '@/types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const CHANNEL_ID = 'lifepulse-reminders';
const MAX_REMINDERS = 12;

export async function initializeNotifications() {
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
  if (!Device.isDevice) return;
  await Notifications.cancelAllScheduledNotificationsAsync();

  const now = new Date();
  const reminders = [
    ...state.goals
      .filter((goal) => !goal.completed && goal.due_date)
      .map((goal) => buildGoalReminder(goal!, now))
      .filter(Boolean),
    ...state.utilityBills
      .filter((bill) => bill.status !== 'paid')
      .map((bill) => buildBillReminder(bill, now))
      .filter(Boolean),
    ...state.subscriptions
      .filter((sub) => sub.status === 'active')
      .map((sub) => buildSubscriptionReminder(sub, now))
      .filter(Boolean),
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

function buildBillReminder(bill: UtilityBill, now: Date): ReminderPayload | null {
  const due = shiftToMorning(bill.due_date);
  const seconds = safeDifference(now, due);
  if (!seconds) return null;
  return {
    title: `${bill.type} bill due soon`,
    body: `Amount ${bill.amount} due ${bill.due_date}.`,
    triggerSeconds: seconds,
  };
}

function buildSubscriptionReminder(sub: Subscription, now: Date): ReminderPayload | null {
  const due = shiftToMorning(sub.next_renewal_date);
  const seconds = safeDifference(now, due);
  if (!seconds) return null;
  return {
    title: `${sub.name} renews soon`,
    body: `Plan renews ${sub.cycle.toLowerCase()} on ${sub.next_renewal_date}.`,
    triggerSeconds: seconds,
  };
}

function shiftToMorning(dateValue: string) {
  const parsed = parseISO(dateValue);
  parsed.setHours(9, 0, 0, 0);
  return parsed;
}

function safeDifference(now: Date, future: Date) {
  const seconds = differenceInSeconds(future, now);
  if (seconds <= 0) return null;
  return Math.max(seconds, MIN_DELAY_SECONDS);
}
