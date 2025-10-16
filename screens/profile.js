import React, { useState, useEffect } from "react";
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  Alert, 
  ScrollView,
  StyleSheet,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Icon from 'react-native-vector-icons/Ionicons';

export default function Profile() {
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    loadUserProfile();
  }, []);

  const loadUserProfile = async () => {
    try {
      const userData = await AsyncStorage.getItem("userData");
      if (userData) {
        const user = JSON.parse(userData);
        setName(user.name || "");
        setAge(user.age || "");
        setEmail(user.email || "");
        setPhone(user.phone || "");
        setAddress(user.address || "");
      }
    } catch (error) {
      console.error("Error loading profile:", error);
    }
  };

  const saveProfile = async () => {
    try {
      if (age && (isNaN(age) || parseInt(age) < 1 || parseInt(age) > 120)) {
        Alert.alert("Error", "Please enter a valid age");
        return;
      }

      const userData = await AsyncStorage.getItem("userData");
      const existingData = userData ? JSON.parse(userData) : {};
      
      const profileData = {
        ...existingData,
        name,
        age,
        email,
        phone,
        address,
      };
      
      await AsyncStorage.setItem("userData", JSON.stringify(profileData));
      
      setIsEditing(false);
      Alert.alert("Success", "Profile updated successfully!");
    } catch (error) {
      Alert.alert("Error", "Failed to save profile");
      console.error("Error saving profile:", error);
    }
  };

  const getInitials = (fullName) => {
    if (!fullName) return "?";
    const names = fullName.trim().split(' ');
    if (names.length === 1) return names[0].charAt(0).toUpperCase();
    return (names[0].charAt(0) + names[names.length - 1].charAt(0)).toUpperCase();
  };

  return (
    <View style={styles.container}>
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header with Gradient Effect */}
        <View style={styles.headerBackground}>
          <View style={styles.headerOverlay} />
        </View>

        {/* Profile Card */}
        <View style={styles.profileCard}>
          {/* Avatar */}
          <View style={styles.avatarContainer}>
            <View style={styles.avatarGlow} />
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {getInitials(name)}
              </Text>
            </View>
            <View style={styles.statusBadge}>
              <View style={styles.statusDot} />
            </View>
          </View>

          {/* User Info */}
          <View style={styles.userInfo}>
            <Text style={styles.userName}>
              {name || "Your Name"}
            </Text>
            <View style={styles.emailContainer}>
              <Icon name="mail" size={14} color="#9D4EDD" />
              <Text style={styles.userEmail}>
                {email || "your.email@example.com"}
              </Text>
            </View>
          </View>


        </View>

        {/* Information Section */}
        <View style={styles.infoSection}>
          {/* Section Header */}
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Personal Details</Text>
              <Text style={styles.sectionSubtitle}>
                {isEditing ? "Update your information" : "Your profile information"}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setIsEditing(!isEditing)}
              style={styles.editButton}
            >
              <Icon 
                name={isEditing ? "close-circle" : "create"} 
                size={22} 
                color={isEditing ? "#FF6B6B" : "#9D4EDD"} 
              />
            </TouchableOpacity>
          </View>

          {/* Form Fields */}
          <View style={styles.formContainer}>
            {/* Full Name */}
            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Full Name</Text>
                {isEditing && <Text style={styles.requiredStar}>*</Text>}
              </View>
              <View style={[
                styles.inputWrapper,
                isEditing && styles.inputWrapperActive
              ]}>
                <View style={styles.iconCircle}>
                  <Icon name="person" size={18} color="#9D4EDD" />
                </View>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Enter your full name"
                  placeholderTextColor="#CBD5E0"
                  editable={isEditing}
                  style={styles.input}
                />
              </View>
            </View>

            {/* Age */}
            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Age</Text>
              </View>
              <View style={[
                styles.inputWrapper,
                isEditing && styles.inputWrapperActive
              ]}>
                <View style={styles.iconCircle}>
                  <Icon name="calendar" size={18} color="#9D4EDD" />
                </View>
                <TextInput
                  value={age}
                  onChangeText={setAge}
                  placeholder="Enter your age"
                  placeholderTextColor="#CBD5E0"
                  keyboardType="numeric"
                  editable={isEditing}
                  style={styles.input}
                />
              </View>
            </View>

            {/* Email */}
            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Email Address</Text>
                {isEditing && <Text style={styles.requiredStar}>*</Text>}
              </View>
              <View style={[
                styles.inputWrapper,
                isEditing && styles.inputWrapperActive
              ]}>
                <View style={styles.iconCircle}>
                  <Icon name="mail" size={18} color="#9D4EDD" />
                </View>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="Enter your email"
                  placeholderTextColor="#CBD5E0"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  editable={isEditing}
                  style={styles.input}
                />
              </View>
            </View>

            {/* Phone Number */}
            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Phone Number</Text>
              </View>
              <View style={[
                styles.inputWrapper,
                isEditing && styles.inputWrapperActive
              ]}>
                <View style={styles.iconCircle}>
                  <Icon name="call" size={18} color="#9D4EDD" />
                </View>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="Enter your phone number"
                  placeholderTextColor="#CBD5E0"
                  keyboardType="phone-pad"
                  editable={isEditing}
                  style={styles.input}
                />
              </View>
            </View>

            {/* Address */}
            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Address</Text>
              </View>
              <View style={[
                styles.inputWrapper,
                styles.inputWrapperMultiline,
                isEditing && styles.inputWrapperActive
              ]}>
                <View style={[styles.iconCircle, styles.iconCircleTop]}>
                  <Icon name="location" size={18} color="#9D4EDD" />
                </View>
                <TextInput
                  value={address}
                  onChangeText={setAddress}
                  placeholder="Enter your address"
                  placeholderTextColor="#CBD5E0"
                  multiline
                  numberOfLines={3}
                  editable={isEditing}
                  style={[styles.input, styles.inputMultiline]}
                />
              </View>
            </View>
          </View>

          {/* Action Buttons */}
          {isEditing && (
            <View style={styles.buttonContainer}>
              <TouchableOpacity
                onPress={() => setIsEditing(false)}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={saveProfile}
                style={styles.saveButton}
              >
                <Icon name="checkmark-circle" size={20} color="#FFF" />
                <Text style={styles.saveButtonText}>Save Changes</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA"
  },
  scrollView: {
    flex: 1
  },
  scrollContent: {
    paddingBottom: 40
  },
  headerBackground: {
    height: 180,
    backgroundColor: "#9D4EDD",
    position: "relative"
  },
  headerOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.05)"
  },
  profileCard: {
    marginHorizontal: 20,
    marginTop: -100,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 24,
    shadowColor: "#9D4EDD",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
    alignItems: "center"
  },
  avatarContainer: {
    position: "relative",
    marginBottom: 16
  },
  avatarGlow: {
    position: "absolute",
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "#9D4EDD",
    opacity: 0.2,
    top: -5,
    left: -5
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#9D4EDD",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 4,
    borderColor: "#FFFFFF"
  },
  avatarText: {
    fontSize: 40,
    fontWeight: "bold",
    color: "#FFFFFF"
  },
  statusBadge: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF"
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#10B981"
  },
  userInfo: {
    alignItems: "center",
    marginBottom: 20
  },
  userName: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1A202C",
    marginBottom: 6
  },
  emailContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  userEmail: {
    fontSize: 14,
    color: "#718096"
  },
  statsRow: {
    flexDirection: "row",
    width: "100%",
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0"
  },
  statItem: {
    flex: 1,
    alignItems: "center",
    gap: 4
  },
  statValue: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1A202C",
    marginTop: 4
  },
  statLabel: {
    fontSize: 12,
    color: "#A0AEC0"
  },
  statDivider: {
    width: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 8
  },
  infoSection: {
    marginHorizontal: 20,
    marginTop: 24,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0"
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1A202C",
    marginBottom: 4
  },
  sectionSubtitle: {
    fontSize: 13,
    color: "#A0AEC0"
  },
  editButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#F7F8FA",
    justifyContent: "center",
    alignItems: "center"
  },
  formContainer: {
    gap: 18
  },
  inputGroup: {
    marginBottom: 4
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    gap: 4
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#4A5568",
    textTransform: "uppercase",
    letterSpacing: 0.5
  },
  requiredStar: {
    color: "#EF4444",
    fontSize: 14,
    fontWeight: "bold"
  },
  inputWrapper: {
    backgroundColor: "#F8F9FA",
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 4
  },
  inputWrapperActive: {
    backgroundColor: "#FFFFFF",
    borderColor: "#9D4EDD",
    shadowColor: "#9D4EDD",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2
  },
  inputWrapperMultiline: {
    alignItems: "flex-start",
    paddingVertical: 8
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#F0E6FF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12
  },
  iconCircleTop: {
    marginTop: 4
  },
  input: {
    flex: 1,
    padding: 12,
    fontSize: 15,
    color: "#1A202C",
    fontWeight: "500"
  },
  inputMultiline: {
    minHeight: 80,
    textAlignVertical: "top"
  },
  buttonContainer: {
    flexDirection: "row",
    gap: 12,
    marginTop: 24
  },
  cancelButton: {
    flex: 1,
    backgroundColor: "#F7F8FA",
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#E2E8F0"
  },
  cancelButtonText: {
    color: "#718096",
    fontSize: 16,
    fontWeight: "600"
  },
  saveButton: {
    flex: 2,
    backgroundColor: "#9D4EDD",
    paddingVertical: 16,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: "#9D4EDD",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
    letterSpacing: 0.3
  }
});