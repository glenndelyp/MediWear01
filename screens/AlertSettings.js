import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  Alert,
  Switch,
  Platform,
  Modal,
  Animated,
  Image,
} from 'react-native';
import { AntDesign } from '@expo/vector-icons';
import BluetoothService from '../services/BluetoothService'; 
import { db, auth } from '../services/firebaseConfig'; 
import { collection, doc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore'; 
import * as Haptics from 'expo-haptics';


import phoneIcon from '../assets/iphone.png';
import watchIcon from '../assets/watch.png';
import bothIcon from '../assets/mobile.png';


// Custom Notification Modal Component
const CustomNotificationModal = ({ visible, medicationData, onDismiss, onWait, showWaitOption }) => {
  const scaleAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }).start();
    } else {
      scaleAnim.setValue(0);
    }
  }, [visible]);

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <View style={modalStyles.overlay}>
        <Animated.View 
          style={[
            modalStyles.container,
            {
              transform: [{ scale: scaleAnim }]
            }
          ]}
        >
          <View style={modalStyles.iconContainer}>
            <View style={modalStyles.bellCircle}>
              <AntDesign name="bell" size={32} color="#fff" />
              
            </View>
            <View style={modalStyles.badge}>
              <Text style={modalStyles.badgeText}>1</Text>
            </View>
          </View>

          <Text style={modalStyles.title}>Reminder</Text>
          <Text style={modalStyles.medicineName}>
            💊 {medicationData?.title || 'Time to take your medication'}
          </Text>
          <Text style={modalStyles.description}>
            {medicationData?.message || ''}
          </Text>

          <View style={modalStyles.buttonContainer}>
            <TouchableOpacity 
              style={modalStyles.dismissButton}
              onPress={onDismiss}
            >
              <Text style={modalStyles.dismissButtonText}>Dismiss</Text>
            </TouchableOpacity>

            {showWaitOption && (
              <TouchableOpacity 
                style={modalStyles.waitButton}
                onPress={onWait}
              >
                <Text style={modalStyles.waitButtonText}>Wait 10 min</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity 
              style={modalStyles.okButton}
              onPress={onDismiss}
            >
              <Text style={modalStyles.okButtonText}>OK</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

export default function AlertSettings({ navigation, route }) {
  const medicineData = route?.params?.medicineData;
  const user = auth.currentUser; 
  
  const [alertType, setAlertType] = useState('both'); 
  const [earlyReminder, setEarlyReminder] = useState(false);
  const [waitOption, setWaitOption] = useState(false);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [currentMedicationAlert, setCurrentMedicationAlert] = useState(null);


  const scheduleAlarmAlerts = async (medicationData) => {
    if (!medicationData.reminderEnabled || !medicationData.reminderTimes || medicationData.reminderTimes.length === 0) {
      console.log('Reminders disabled or no times set');
      return;
    }


    medicationData.reminderTimes.forEach(async (timeString, index) => {
      const dateString = medicationData.reminderDates?.[index] || medicationData.startDate;
      
      try {
        const date = new Date(dateString);
        const [time, meridiem] = timeString.split(' ');
        const [hours, minutes] = time.split(':').map(Number);

        let hour24 = hours;
        if (meridiem === 'PM' && hours !== 12) {
          hour24 = hours + 12;
        } else if (meridiem === 'AM' && hours === 12) {
          hour24 = 0;
        }

        date.setHours(hour24, minutes, 0, 0);

        let alertTime = new Date(date);
        if (medicationData.alertSettings?.earlyReminder) {
          alertTime.setMinutes(alertTime.getMinutes() - 5);
        }

        const now = new Date();
        const timeUntilAlert = alertTime - now;

        if (timeUntilAlert > 0) {
          
          // Also schedule in-app alert with custom modal
          setTimeout(async () => {
            // Triple vibration pattern (like an alarm)
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 200);
            setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 400);
            setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success), 600);
            
            // Show custom styled modal instead of Alert.alert
            setCurrentMedicationAlert({
              title: medicationData.alertSettings?.earlyReminder 
                ? `⏰ Upcoming: ${medicationData.name}`
                : `Time to take ${medicationData.name}`,
              message: `${medicationData.dosage} - ${timeString}${medicationData.takeWithFood ? '\n🍽️ Take with food' : ''}`,
              ...medicationData
            });
            setShowNotificationModal(true);
          }, timeUntilAlert);

        } else {
          console.log(`⏭️ Skipping past reminder: ${timeString}`);
        }
      } catch (error) {
        console.error('Error scheduling alarm:', error);
      }
    });

  };

  const handleCompleteSetup = async () => {
    if (!medicineData) {
      Alert.alert('Error', 'Medicine data is missing');
      return;
    }
    
    if (!user) {
      Alert.alert('Authentication Error', 'You must be logged in');
      navigation.navigate('Login');
      return;
    }

    const finalMedicineData = {
      ...medicineData,
      alertSettings: {
        alertType,
        earlyReminder,
        waitOption,
      },
    };

    try {
      // Handle based on alert type
      switch (alertType) {
        case 'phone':
          await handlePhoneOnly(finalMedicineData);
          break;
          
        case 'watch':
          await handleWatchOnly(finalMedicineData);
          break;
          
        case 'both':
          await handleBothDevices(finalMedicineData);
          break;
          
        default:
          Alert.alert('Error', 'Invalid alert type selected');
      }
      
    } catch (error) {
      console.error('Failed to complete setup:', error);
      Alert.alert('Error', 'Failed to save medication. Please try again.');
    }
  };

  const handlePhoneOnly = async (medicationData) => {
    try {
      console.log('📱 Processing Phone Only setup...');
      
      const finalId = await saveToFirestore(medicationData);
      const medicationWithId = { ...medicationData, id: finalId };
      
      scheduleAlarmAlerts(medicationWithId);
      
      Alert.alert(
        'Success!',
        `Medication ${medicineData.isEditing ? 'updated' : 'added'}`,
        [{ text: 'OK', onPress: () => navigation.navigate('Home') }]
      );
    } catch (error) {
      console.error('Phone only setup failed:', error);
      throw error;
    }
  };

  const handleWatchOnly = async (medicationData) => {
    try {
      console.log('⌚ Processing Watch Only setup...');
      
      const connectionStatus = BluetoothService.getConnectionStatus();
      
      if (!connectionStatus.isConnected) {
        Alert.alert(
          'No Device Connected',
          'Please connect to your MediWear device first to use Watch Only mode.',
          [{ text: 'OK' }]
        );
        return;
      }
      
      Alert.alert('Syncing to Watch...', 'Sending to MediWear device. Please check your watch for confirmation.');
      
      const response = await BluetoothService.syncMedicationToDevice(medicationData);
      
      if (response.success) {
        Alert.alert(
          'Synced to Watch! ✓',
          'Medication has been added to your MediWear device only.',
          [{ text: 'OK', onPress: () => navigation.navigate('Home') }]
        );
      } else {
        Alert.alert(
          'Sync Declined',
          'Medication was declined on your watch. Please try again.',
          [{ text: 'OK' }]
        );
      }
      
    } catch (error) {
      console.error('❌ Watch only sync error:', error);
      
      if (error.message === 'Device confirmation timeout') {
        Alert.alert(
          'Sync Timeout',
          'No response from device. Please check your MediWear device and try again.',
          [{ text: 'OK' }]
        );
      } else {
        Alert.alert(
          'Sync Failed',
          `Could not sync to device: ${error.message}. Please try again.`,
          [{ text: 'OK' }]
        );
      }
    }
  };

  const handleBothDevices = async (medicationData) => {
    try {
      console.log('📱⌚ Processing Both Devices setup...');
      
      const finalId = await saveToFirestore(medicationData);
      const medicationWithId = { ...medicationData, id: finalId };
      
      scheduleAlarmAlerts(medicationWithId);
      
      Alert.alert(
        'Sync to MediWear?',
        'Medication saved with notifications enabled. Sync to your MediWear device now?',
        [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => {
              navigation.navigate('Home');
            }
          },
          {
            text: 'Sync Now',
            onPress: () => syncToDeviceForBoth(medicationWithId)
          }
        ]
      );
      
    } catch (error) {
      console.error('Both devices setup failed:', error);
      throw error;
    }
  };

  const syncToDeviceForBoth = async (medicationData) => {
    try {
      const connectionStatus = BluetoothService.getConnectionStatus();
      
      if (!connectionStatus.isConnected) {
        Alert.alert(
          'No Device Connected',
          'Medication has been saved to your phone with notifications. Connect to your MediWear device later to sync.',
          [{ text: 'OK', onPress: () => navigation.navigate('Home') }]
        );
        return;
      }
      
      Alert.alert('Syncing...', 'Sending to MediWear device. Please check your watch.');
      
      const response = await BluetoothService.syncMedicationToDevice(medicationData);
      
      if (response.success) {
        Alert.alert(
          'Fully Synced! ✓',
          'Medication is now available on both your phone and MediWear device with notifications enabled.',
          [{ text: 'OK', onPress: () => navigation.navigate('Home') }]
        );
      } else {
        Alert.alert(
          'Device Sync Declined',
          'Medication was declined on device but remains saved on your phone with notifications.',
          [{ text: 'OK', onPress: () => navigation.navigate('Home') }]
        );
      }
      
    } catch (error) {
      console.error('❌ Sync error:', error);
      
      if (error.message === 'Device confirmation timeout') {
        Alert.alert(
          'Sync Timeout',
          'No response from device. Medication is saved on your phone with notifications. You can sync later from the app.',
          [{ text: 'OK', onPress: () => navigation.navigate('Home') }]
        );
      } else {
        Alert.alert(
          'Sync Failed',
          'Could not sync to device. Medication is saved on your phone with notifications.',
          [{ text: 'OK', onPress: () => navigation.navigate('Home') }]
        );
      }
    }
  };

  const saveToFirestore = async (data) => {
    if (!user) {
      throw new Error("User not logged in.");
    }

    const { alertSettings, isEditing, id, ...medData } = data;

    const firestoreData = {
      userId: user.uid,
      ...medData,
      alertSettings,
      reminderEnabled: medData.reminderEnabled, 
      updatedAt: serverTimestamp(),
    };

    if (isEditing && id) {
      const medicineRef = doc(db, "medications", id);
      await updateDoc(medicineRef, firestoreData);
      console.log("Medication updated in Firestore:", id);
      return id;
    } else {
      const newMedRef = doc(collection(db, "medications"));
      await setDoc(newMedRef, {
        ...firestoreData,
        createdAt: serverTimestamp(),
        id: newMedRef.id 
      });
      console.log("New medication added to Firestore:", newMedRef.id);
      return newMedRef.id;
    }
  };

  const handleBack = () => {
    navigation.navigate('AddMedicine', { 
      medicine: medicineData,
      fromAlertSettings: true 
    });
  };

  const alertTypeOptions = [
  {
    id: 'phone',
    icon: phoneIcon,
    title: 'Phone Only',
    subtitle: 'Alerts on your phone',
  },
  {
    id: 'watch',
    icon: watchIcon,
    title: 'Watch Only',
    subtitle: 'Alerts on your smart watch',
  },
  {
    id: 'both',
    icon: bothIcon,
    title: 'Both Devices',
    subtitle: 'Alerts on phone and watch',
    recommended: true,
  },
];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={handleBack}>
          <AntDesign name="arrowleft" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Alert Settings</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.medicineCard}>
          <View style={styles.medicineIcon}>
            <Text style={styles.medicineIconText}>💊</Text>
          </View>
          <Text style={styles.medicineName}>
            {medicineData?.name || 'Medicine Name'}
          </Text>
          <Text style={styles.medicineDosage}>
            Take: {medicineData?.dosage || 'dosage'}
          </Text>
          <Text style={styles.medicineFrequency}>
            {medicineData?.frequency || 'frequency'}
          </Text>
          {medicineData?.reminderTimes && medicineData.reminderTimes.length > 0 && (
            <View style={styles.timeContainer}>
              <Text style={styles.timeIcon}>🕘</Text>
              <Text style={styles.timeText}>
                {medicineData.reminderTimes.join(', ')}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>How would you like to be reminded?</Text>
          {alertTypeOptions.map((option) => (
            <TouchableOpacity
              key={option.id}
              style={[
                styles.optionCard,
                alertType === option.id && styles.optionCardSelected
              ]}
              onPress={() => setAlertType(option.id)}
            >
                <View style={styles.optionLeft}>
                  <View style={styles.optionIconContainer}>
                    <Image source={option.icon} style={{ width: 28, height: 28, resizeMode: 'contain' }} />
                  </View>
                  <View style={styles.optionContent}>
                    <Text style={styles.optionTitle}>{option.title}</Text>
                    <Text style={styles.optionSubtitle}>{option.subtitle}</Text>
                    {option.recommended && (
                      <View style={styles.recommendedBadge}>
                        <Text style={styles.recommendedText}>Recommended</Text>
                      </View>
                    )}
                  </View>
                </View>
              {alertType === option.id && (
                <View style={styles.checkmark}>
                  <Text style={styles.checkmarkText}>✓</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Additional Option</Text>

          <TouchableOpacity
            style={[
              styles.toggleOptionCard,
              earlyReminder && styles.toggleOptionCardActive
            ]}
            onPress={() => setEarlyReminder(!earlyReminder)}
          >
            <View style={styles.optionLeft}>
              <View style={styles.toggleIconContainer}>
                <Text style={styles.optionIcon}>🔔</Text>
              </View>
              <View style={styles.optionContent}>
                <Text style={styles.optionTitle}>Early Reminder</Text>
                <Text style={styles.optionSubtitle}>Get a gentle alert 5 minutes early</Text>
              </View>
            </View>
            <Switch
              value={earlyReminder}
              onValueChange={setEarlyReminder}
              thumbColor={earlyReminder ? '#9D4EDD' : '#f4f3f4'}
              trackColor={{ false: '#767577', true: '#E8D5F2' }}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.toggleOptionCard,
              waitOption && styles.toggleOptionCardActive
            ]}
            onPress={() => setWaitOption(!waitOption)}
          >
            <View style={styles.optionLeft}>
              <View style={styles.toggleIconContainer}>
                <Text style={styles.optionIcon}>⏰</Text>
              </View>
              <View style={styles.optionContent}>
                <Text style={styles.optionTitle}>Allow "Wait 10 Minutes"</Text>
                <Text style={styles.optionSubtitle}>Option to delay if you're busy</Text>
              </View>
            </View>
            <Switch
              value={waitOption}
              onValueChange={setWaitOption}
              thumbColor={waitOption ? '#9D4EDD' : '#f4f3f4'}
              trackColor={{ false: '#767577', true: '#E8D5F2' }}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.bottomSpacing} />
      </ScrollView>

      <View style={styles.bottomContainer}>
        <TouchableOpacity 
          style={styles.backBottomButton} 
          onPress={handleBack}
        >
          <Text style={styles.backBottomButtonText}>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.completeButton} onPress={handleCompleteSetup}>
          <Text style={styles.completeButtonText}>
            {medicineData?.isEditing ? 'Update Meds' : 'Add Meds'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Custom Styled Modal for Medication Reminders */}
      <CustomNotificationModal
        visible={showNotificationModal}
        medicationData={currentMedicationAlert}
        onDismiss={() => setShowNotificationModal(false)}
        onWait={() => handleWait10Minutes(currentMedicationAlert)}
        showWaitOption={waitOption}
      />
    </SafeAreaView>
  );
}

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 24,
    width: '90%',
    maxWidth: 400,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  iconContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  bellCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#4A5568',
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#ff3b30',
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  badgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1a202c',
    marginBottom: 8,
  },
  medicineName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3748',
    marginBottom: 8,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    color: '#4a5568',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    width: '100%',
  },
  dismissButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#4A5568',
    alignItems: 'center',
  },
  dismissButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  waitButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#4A5568',
    alignItems: 'center',
  },
  waitButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  okButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#4A5568',
    alignItems: 'center',
  },
  okButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  headerSpacer: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  medicineCard: {
    backgroundColor: '#fff',
    margin: 16,
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  medicineIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F3E8FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  medicineIconText: {
    fontSize: 30,
  },
  medicineName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
    marginBottom: 4,
  },
  medicineDosage: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  medicineFrequency: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
  },
  timeIcon: {
    fontSize: 16,
    marginRight: 6,
  },
  timeText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  section: {
    marginHorizontal: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  optionCard: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 2,
    borderColor: '#E5E5E5',
  },
  optionCardSelected: {
    borderColor: '#9D4EDD',
    backgroundColor: '#F9F5FF',
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  optionIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#F8F9FA',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  optionIcon: {
    fontSize: 24,
  },
  optionContent: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  optionSubtitle: {
    fontSize: 13,
    color: '#666',
  },
  recommendedBadge: {
    backgroundColor: '#9D4EDD',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  recommendedText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  checkmark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#9D4EDD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmarkText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  toggleOptionCard: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E5E5E5',
  },
  toggleOptionCardActive: {
    borderColor: '#9D4EDD',
    backgroundColor: '#F9F5FF',
  },
  toggleIconContainer: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#F8F9FA',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  bottomSpacing: {
    height: 20,
  },
  bottomContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E5E5E5',
    gap: 12,
  },
  backBottomButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#F8F9FA',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E5E5',
  },
  backBottomButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  completeButton: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#9D4EDD',
    alignItems: 'center',
  },
  completeButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});