import React, { useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { AntDesign } from '@expo/vector-icons';

export default function NotificationLog({ navigation, route }) {
  const { notifications = [], onMarkAsRead } = route.params || {};

  useEffect(() => {
    if (onMarkAsRead) {
      onMarkAsRead();
    }
  }, []);

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInMinutes = Math.floor((now - date) / (1000 * 60));
    
    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes} min ago`;
    
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
    
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
    
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getActionStyle = (action) => {
    switch (action) {
      case 'acknowledged':
        return {
          icon: 'checkcircle',
          iconType: 'ant',
          text: 'Taken',
          color: '#10B981',
          backgroundColor: '#D1FAE5',
          borderColor: '#6EE7B7',
        };
      case 'dismissed':
        return {
          icon: 'closecircle',
          iconType: 'ant',
          text: 'Dismissed',
          color: '#6B7280',
          backgroundColor: '#F3F4F6',
          borderColor: '#D1D5DB',
        };
      case 'missed':
        return {
          icon: 'exclamationcircle',
          iconType: 'ant',
          text: 'Missed',
          color: '#EF4444',
          backgroundColor: '#FEE2E2',
          borderColor: '#FCA5A5',
        };
      default:
        return {
          icon: 'questioncircle',
          iconType: 'ant',
          text: 'Pending',
          color: '#9D4EDD',
          backgroundColor: '#F3E8FF',
          borderColor: '#C084FC',
        };
    }
  };

  const groupNotificationsByDate = (notifications) => {
    const groups = {};
    
    notifications.forEach(notification => {
      const date = new Date(notification.time);
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      
      let groupKey;
      if (date.toDateString() === today.toDateString()) {
        groupKey = 'Today';
      } else if (date.toDateString() === yesterday.toDateString()) {
        groupKey = 'Yesterday';
      } else {
        groupKey = date.toLocaleDateString('en-US', { 
          month: 'long', 
          day: 'numeric',
          year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined
        });
      }
      
      if (!groups[groupKey]) {
        groups[groupKey] = [];
      }
      groups[groupKey].push(notification);
    });
    
    return groups;
  };

  const groupedNotifications = groupNotificationsByDate(notifications);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={() => navigation.goBack()}
        >
          <AntDesign name="arrowleft" size={24} color="#1F2937" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Notifications</Text>
          {notifications.length > 0 && (
            <Text style={styles.headerSubtitle}>
              {notifications.length} {notifications.length === 1 ? 'notification' : 'notifications'}
            </Text>
          )}
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView 
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {notifications.length > 0 ? (
          Object.keys(groupedNotifications).map((dateGroup, groupIndex) => (
            <View key={groupIndex} style={styles.dateGroup}>
              <Text style={styles.dateGroupTitle}>{dateGroup}</Text>
              
              {groupedNotifications[dateGroup].map((notification, index) => {
                const actionStyle = getActionStyle(notification.action);
                
                return (
                  <View key={notification.id || index} style={styles.notificationCard}>
                    <View style={styles.cardContent}>
                      <View style={[
                        styles.medicineIconContainer,
                        { backgroundColor: actionStyle.backgroundColor }
                      ]}>
                        <Text style={styles.medicineIcon}>💊</Text>
                      </View>
                      
                      <View style={styles.notificationContent}>
                        <Text style={styles.medicineName}>
                          {notification.medicineName}
                        </Text>
                        <Text style={styles.medicineDosage}>
                          {notification.dosage}
                        </Text>
                        <View style={styles.timeAndStatus}>
                          <Text style={styles.notificationTime}>
                            {formatTime(notification.time)}
                          </Text>
                        </View>
                      </View>

                      <View style={[
                        styles.statusBadge,
                        { 
                          backgroundColor: actionStyle.backgroundColor,
                          borderColor: actionStyle.borderColor,
                        }
                      ]}>
                        <AntDesign 
                          name={actionStyle.icon} 
                          size={16} 
                          color={actionStyle.color} 
                        />
                      </View>
                    </View>

                    <View style={[
                      styles.actionFooter,
                      { backgroundColor: actionStyle.backgroundColor }
                    ]}>
                      <Text style={[
                        styles.actionStatusText,
                        { color: actionStyle.color }
                      ]}>
                        {actionStyle.text}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          ))
        ) : (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
              <AntDesign name="bells" size={48} color="#D1D5DB" />
            </View>
            <Text style={styles.emptyTitle}>No Notifications Yet</Text>
            <Text style={styles.emptySubtitle}>
              Your medication reminders and alerts will appear here
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  headerContent: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  headerSpacer: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  dateGroup: {
    marginBottom: 20,
  },
  dateGroupTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
    marginLeft: 4,
  },
  notificationCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  medicineIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  medicineIcon: {
    fontSize: 26,
  },
  notificationContent: {
    flex: 1,
    justifyContent: 'center',
  },
  medicineName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
    letterSpacing: -0.3,
  },
  medicineDosage: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 4,
  },
  timeAndStatus: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  notificationTime: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  statusBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  actionFooter: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.03)',
  },
  actionStatusText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 100,
    paddingHorizontal: 32,
  },
  emptyIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  emptySubtitle: {
    fontSize: 15,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 22,
  },
});