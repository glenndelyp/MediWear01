import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Configure notification behavior for alarms - CRITICAL FOR DISPLAY
Notifications.setNotificationHandler({
  handleNotification: async () => ({     
    shouldShowBanner: true,      
    shouldShowList: true,       
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

class NotificationService {
  constructor() {
    this.notificationSubscription = null;
    this.responseSubscription = null;
  }

  // Request notification permissions
  async registerForPushNotificationsAsync() {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('medication-alarms', {
        name: 'Medication Alarms',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#9D4EDD',
        sound: 'default',
        enableVibrate: true,
        enableLights: true,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        bypassDnd: true,
      });
    }

    if (!Device.isDevice) {
      console.log('⚠️ Running on simulator - notifications may not work properly');
      return true;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
          allowCriticalAlerts: true,
        },
        android: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
        },
      });
      finalStatus = status;
    }
    
    if (finalStatus !== 'granted') {
      Alert.alert(
        'Permission Required',
        'Please enable notifications in your device settings to receive medication alarms.',
        [{ text: 'OK' }]
      );
      return false;
    }

    console.log('✅ Notification permissions granted');
    return true;
  }

  // Schedule alarm for a medicine based on reminderTimes only (NO DATE)
async scheduleAlarmForMedicine(medicine) {
  try {
    if (!medicine.reminderEnabled || !medicine.reminderTimes || medicine.reminderTimes.length === 0) {
      console.log(`⚠️ No alarms enabled for ${medicine.name}`);
      return null;
    }

    // Cancel existing alarms for this medicine
    await this.cancelMedicineAlarms(medicine.id);

    const scheduledAlarms = [];
    const now = new Date();
    const currentTime = `${now.getHours()}:${now.getMinutes().toString().padStart(2, '0')}`;

    console.log(`⏰ Scheduling alarms for ${medicine.name}`);
    console.log(`🕐 Current time: ${now.toLocaleTimeString()}`);

    // Schedule alarm for each reminder time
    for (const reminderTime of medicine.reminderTimes) {
      const alarmDate = this.createAlarmDate(reminderTime);
      
      if (!alarmDate) {
        console.log(`❌ Invalid time format: ${reminderTime}`);
        continue;
      }

      const timeDiff = alarmDate.getTime() - now.getTime();
      const minutesUntilAlarm = Math.floor(timeDiff / 60000);

      // If the time has already passed today OR less than 1 minute away, schedule for tomorrow
      if (minutesUntilAlarm < 1) {
        alarmDate.setDate(alarmDate.getDate() + 1);
        const newTimeDiff = alarmDate.getTime() - now.getTime();
        const newMinutesUntilAlarm = Math.floor(newTimeDiff / 60000);
        console.log(`⏭️ Time already passed or too soon, scheduling for tomorrow: ${alarmDate.toLocaleString()}`);
        console.log(`⏱️ Alarm will ring in ${newMinutesUntilAlarm} minutes (${Math.floor(newMinutesUntilAlarm / 60)} hours)`);
      } else {
        console.log(`✅ Scheduling for today: ${alarmDate.toLocaleString()}`);
        console.log(`⏱️ Alarm will ring in ${minutesUntilAlarm} minutes`);
      }

      const notificationContent = {
        title: `💊 Time to take ${medicine.name}`,
        body: `Take ${medicine.dosage}${medicine.takeWithFood ? ' with food' : ''}`,
        data: {
          medicineId: medicine.id,
          medicineName: medicine.name,
          dosage: medicine.dosage,
          scheduledTime: reminderTime,
        },
        sound: 'default',
        priority: Notifications.AndroidImportance.MAX,
        badge: 1,
        categoryIdentifier: 'MEDICATION_REMINDER',
      };

      const notificationId = await Notifications.scheduleNotificationAsync({
        content: notificationContent,
        trigger: {
          date: alarmDate,
          channelId: 'medication-alarms',
        },
      });

      scheduledAlarms.push(notificationId);
      console.log(`✅ Alarm scheduled with ID: ${notificationId}`);
    }

    // Save scheduled alarm IDs
    if (scheduledAlarms.length > 0) {
      await AsyncStorage.setItem(
        `alarms_${medicine.id}`, 
        JSON.stringify(scheduledAlarms)
      );
      console.log(`💾 Saved ${scheduledAlarms.length} alarm IDs for ${medicine.name}`);
    }

    return scheduledAlarms;

  } catch (error) {
    console.error('❌ Error scheduling alarm:', error);
    Alert.alert('Error', 'Failed to schedule alarm. Please try again.');
    return null;
  }
}
  // Create alarm date from reminder time string (e.g., "8:38 PM")
  createAlarmDate(reminderTime) {
    try {
      const [time, meridiem] = reminderTime.trim().split(' ');
      if (!time || !meridiem) {
        console.error('❌ Invalid time format:', reminderTime);
        return null;
      }

      const [hoursStr, minutesStr] = time.split(':');
      if (!hoursStr || !minutesStr) {
        console.error('❌ Invalid time components:', time);
        return null;
      }

      let hours = parseInt(hoursStr, 10);
      const minutes = parseInt(minutesStr, 10);
      
      if (isNaN(hours) || isNaN(minutes) || hours < 1 || hours > 12 || minutes < 0 || minutes > 59) {
        console.error('❌ Invalid time values:', hours, minutes);
        return null;
      }
      
      // Convert to 24-hour format
      if (meridiem.toLowerCase() === 'pm' && hours < 12) {
        hours += 12;
      } else if (meridiem.toLowerCase() === 'am' && hours === 12) {
        hours = 0;
      }

      // Create alarm for TODAY first
      const alarmDate = new Date();
      alarmDate.setHours(hours, minutes, 0, 0);
      
      return alarmDate;
    } catch (error) {
      console.error('❌ Error creating alarm date:', error);
      return null;
    }
  }

  // Cancel all alarms for a specific medicine
  async cancelMedicineAlarms(medicineId) {
    try {
      const alarmIdsJson = await AsyncStorage.getItem(`alarms_${medicineId}`);
      
      if (alarmIdsJson) {
        const alarmIds = JSON.parse(alarmIdsJson);
        
        for (const alarmId of alarmIds) {
          await Notifications.cancelScheduledNotificationAsync(alarmId);
        }
        
        await AsyncStorage.removeItem(`alarms_${medicineId}`);
        console.log(`🗑️ Cancelled ${alarmIds.length} alarms for medicine ${medicineId}`);
      }
    } catch (error) {
      console.error('❌ Error cancelling alarms:', error);
    }
  }

  // Cancel all scheduled alarms
  async cancelAllAlarms() {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      
      const allKeys = await AsyncStorage.getAllKeys();
      const alarmKeys = allKeys.filter(key => key.startsWith('alarms_'));
      
      if (alarmKeys.length > 0) {
        await AsyncStorage.multiRemove(alarmKeys);
      }
      
      console.log('🗑️ Cancelled all scheduled alarms');
    } catch (error) {
      console.error('❌ Error cancelling all alarms:', error);
    }
  }

  // Get all scheduled alarms (for debugging)
  async getScheduledAlarms() {
    try {
      const alarms = await Notifications.getAllScheduledNotificationsAsync();
      console.log(`📋 Total scheduled alarms: ${alarms.length}`);
      alarms.forEach((alarm, index) => {
        console.log(`  ${index + 1}. ${alarm.content.title} - ${new Date(alarm.trigger.value).toLocaleString()}`);
      });
      return alarms;
    } catch (error) {
      console.error('❌ Error getting scheduled alarms:', error);
      return [];
    }
  }

  // Setup listener for when alarm is triggered
  setupAlarmListener() {
    // Remove existing subscriptions
    if (this.responseSubscription) {
      this.responseSubscription.remove();
    }
    if (this.notificationSubscription) {
      this.notificationSubscription.remove();
    }

    // Listen for notification taps
    this.responseSubscription = Notifications.addNotificationResponseReceivedListener(async (response) => {
      console.log('👆 User tapped notification:', response.notification.request.content.title);
      const { medicineId } = response.notification.request.content.data;
      
      if (medicineId) {
        console.log(`📝 User interacted with alarm for medicine ${medicineId}`);
        // You can add navigation or other actions here
      }
    });

    // Listen for when notification is received (foreground)
    this.notificationSubscription = Notifications.addNotificationReceivedListener(async (notification) => {
      console.log('🔔 Alarm received in foreground:', notification.request.content.title);
      const { medicineId, medicineName } = notification.request.content.data;
      
      if (medicineId) {
        console.log(`⏰ Alarm triggered for ${medicineName}`);
        // Optionally reschedule for next day
        await this.rescheduleNextDayAlarm(medicineId);
      }
    });

    console.log('👂 Alarm listeners set up');

    return () => {
      if (this.responseSubscription) {
        this.responseSubscription.remove();
      }
      if (this.notificationSubscription) {
        this.notificationSubscription.remove();
      }
    };
  }

  // Reschedule alarm for next day after it triggers
  async rescheduleNextDayAlarm(medicineId) {
    try {
      // Get medicine data from storage or Firestore
      // For now, just log
      console.log(`🔄 Will reschedule alarm for medicine ${medicineId} for tomorrow`);
      // Implement your rescheduling logic here if needed
    } catch (error) {
      console.error('❌ Error rescheduling alarm:', error);
    }
  }
}

export default new NotificationService();