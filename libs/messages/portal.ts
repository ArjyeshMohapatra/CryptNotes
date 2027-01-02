export const PORTAL_MESSAGES = {
  brand: {
    name: "CryptNotes",
  },
  common: {
    confirm: "Confirm",
    cancel: "Cancel",
    delete: "Delete",
    create: "Create",
    creating: "Creating...",
    saving: "Saving...",
    decrypting: "Decrypting...",
    rename: "Rename",
    pin: "Pin",
    unpin: "Unpin",
    favorite: "Favorite",
    unfavorite: "Unfavorite",
    readOnly: "Read only",
    enableReadOnly: "Enable read-only mode",
    disableReadOnly: "Disable read-only mode",
    showPassword: "Show password",
    hidePassword: "Hide password",
  },
  auth: {
    login: {
      title: "Welcome back",
      submit: "Log in",
      loading: "Unlocking...",
      switchPrompt: "New to CryptNotes?",
      switchLink: "Create an account",
      failed: "Login failed",
      unlockFailed: "Failed to unlock account. Check your credentials.",
    },
    signup: {
      title: "Create your account",
      submit: "Create account",
      loading: "Creating keys...",
      switchPrompt: "Already have an account?",
      switchLink: "Log in",
      failed: "Signup failed",
      genericError: "Something went wrong during signup",
      keyStorageError:
        "Account created, but your browser could not save the encryption key. Please allow site storage/IndexedDB and log in.",
    },
    placeholders: {
      username: "yourname",
      email: "you@example.com",
      currentPassword: "Enter your password",
      newPassword: "At least 6 characters",
    },
  },
  notes: {
    session: {
      restoring: "Unlocking workspace...",
      loggedOutTitle: "You are logged out",
      loggedOutDescription: "Log in to unlock your local encryption key.",
      goToLogin: "Go to Login",
      logoutFailed: "Backend logout failed.",
      logoutAllFailed:
        "Could not log out all devices. Other sessions may still be active.",
    },
    defaults: {
      untitledNotebook: "Untitled Notebook",
      untitledNote: "Untitled Note",
      unableToDecrypt: "[Unable to decrypt]",
      noNotebook: "No notebook",
    },
    nav: {
      allNotes: "All Notes",
      notebooks: "Notebooks",
      favorites: "Favorites",
      bin: "Bin",
      settings: "Settings",
      logout: "Logout",
      expandSidebar: "Extend sidebar",
      collapseSidebar: "Collapse sidebar",
      theme: {
        label: "Appearance",
        system: "System",
        dark: "Dark",
        light: "Light",
      },
    },
    search: {
      notes: "Search Notes",
      notebooks: "Search notebooks",
      bin: "Search in bin...",
    },
    sections: {
      pinned: "Pinned",
      notes: "Notes",
      favorites: "Favorites",
      notebooks: "Notebooks",
      backToNotebooks: "All Notebooks",
    },
    empty: {
      noNotebooks: "No notebooks yet.",
      noNotes: "No notes yet. Click + to create one.",
      noDeletedNotes: "No deleted notes.",
      loadingContent: "Decrypting note content...",
      selectOrCreateHint:
        "Select a note from the list, or click the + button in the top bar to start writing immediately.",
      newNote: "New Note",
    },
    saveStatus: {
      dirty: "Unsaved changes",
      saving: "Saving...",
      saved: "Saved",
      error: "Save failed",
    },
    errors: {
      loadWorkspace: "Failed to load workspace data.",
      createNotebook: "Failed to create notebook.",
      renameNotebook: "Failed to rename notebook.",
      updateNotebook: "Failed to update notebook.",
      deleteNotebook: "Failed to delete notebook.",
      deleteNotebookRestricted:
        "Cannot delete notebook while it still contains notes or sub-notebooks.",
      createNote: "Failed to create note.",
      renameNote: "Failed to rename note.",
      moveNote: "Failed to move note.",
      updateNote: "Failed to update note.",
      deleteNote: "Failed to delete note.",
      loadContent: "Failed to load note content.",
      saveContent: "Failed to save note content.",
    },
    bin: {
      emptyAllLabel: "Permanently delete all items in bin",
      restore: "Restore",
      deletePermanently: "Delete permanently",
      moveToBin: "Move to bin",
      emptyBinPartialFailure: (count: number) =>
        `Could not permanently delete ${count} item${count === 1 ? "" : "s"} from bin. Please try again.`,
    },
    confirmDelete: {
      notebookTitle: "Delete notebook?",
      notebookMessage: (name: string) =>
        `Are you sure you want to delete "${name}"? Notebooks containing notes or sub-notebooks cannot be deleted.`,
      notebookTrashTitle: "Move notebook to bin?",
      notebookTrashMessage: (name: string) =>
        `Move "${name}" to the bin? You can restore it later.`,
      notebookTrashCheckbox:
        "Also move all notes inside this notebook to the bin",
      notebookPermanentTitle: "Delete notebook permanently?",
      notebookPermanentMessage: (name: string) =>
        `Permanently delete "${name}"? This action cannot be undone.`,
      notebookPermanentCheckbox:
        "Also permanently delete all notes inside this notebook",
      noteTitle: "Delete note?",
      noteMessage: (title: string) =>
        `Are you sure you want to delete "${title}"?`,
      notePermanentTitle: "Delete note permanently?",
      notePermanentMessage: (title: string) =>
        `Permanently delete "${title}"? This action cannot be undone.`,
      emptyBinTitle: "Empty bin permanently?",
      emptyBinMessage:
        "Permanently delete all notes and notebooks in the bin? This action cannot be undone.",
      confirmLabel: "Delete",
      moveToBinLabel: "Move to bin",
      deletePermanentlyLabel: "Delete permanently",
      cancelLabel: "Cancel",
    },
  },
  noteLock: {
    lockNote: "Lock note",
    unlockNote: "Unlock note",
    removeLock: "Remove lock",
    removeLockTitle: "Remove note lock",
    removeLockPermanentTitle: "Remove lock permanently",
    lockedTitle: "Note locked",
    lockedDescription:
      "This note is locked. Enter its password to view or edit it.",
    setPerNoteTitle: "Lock this note",
    setPerNoteMessage: (title: string) =>
      `Enter and confirm a password to lock "${title}".`,
    unlockMessage: (title: string) =>
      `Enter the password to view "${title}".`,
    removeLockMessage: (title: string) =>
      `Enter the password to permanently unlock "${title}".`,
    enterPasswordPlaceholder: "Enter password",
    confirmPasswordPlaceholder: "Confirm password",
    minPasswordError: "Password must be at least 6 characters.",
    passwordMismatch: "Passwords do not match.",
    enterPasswordRequired: "Please enter the note lock password.",
    incorrectPassword: "Incorrect note lock password.",
    lockFailed: "Could not lock note.",
    enableNoteLockFirst:
      "Enable Note Lock in Settings → Privacy before locking notes.",
    setSharedPasswordFirst:
      "Set a shared note lock password in Settings → Privacy before locking notes.",
    removeLockFailed: "Could not remove note lock.",
    genericError: "Something went wrong. Please try again.",
  },
  appLock: {
    title: "CryptNotes Locked",
    welcomeMessage: (username: string) =>
      `Welcome back, ${username}. Enter your app lock password to unlock.`,
    resetMessage: (username: string) =>
      `Enter the account password for ${username} to disable app lock.`,
    appLockPlaceholder: "App lock password",
    accountPasswordPlaceholder: "Account password",
    unlockButton: "Unlock",
    disableAndUnlockButton: "Disable app lock & unlock",
    forgotPassword: "Forgot app lock password?",
    useAppLockPassword: "Use app lock password",
    incorrectAppLockPassword: "Incorrect app lock password.",
    incorrectAccountPassword: "Incorrect account password.",
    verifyFailed: "Could not verify password. Please try again.",
  },
  settings: {
    title: "Settings",
    tabs: {
      profile: "Profile",
      authentication: "Authentication",
      privacy: "Privacy",
    },
    profile: {
      emailTitle: "Email address",
      emailComingSoonDescription:
        "Email changes will be available once verification codes are enabled.",
      comingSoon: "Coming soon",
      sessionsTitle: "Sessions",
      signOutDeviceTitle: "Sign out of this device",
      signOutDeviceDescription:
        "Clears the unlocked encryption key stored in this browser.",
      signOutAllTitle: "Sign out everywhere",
      signOutAllDescription:
        "Revokes every active session, including this browser.",
      logoutAllButton: "Logout all devices",
      deleteAccountTitle: "Delete account",
      deleteAccountDescription:
        "Permanently erases your profile, encryption keys, notebooks, and notes.",
      deleteAccountButton: "Delete account",
    },
    authentication: {
      title: "Change password",
      description:
        "Your encryption key is securely re-wrapped locally so your existing notes remain accessible.",
      currentPasswordLabel: "Current password",
      newPasswordLabel: "New password",
      confirmNewPasswordLabel: "Confirm new password",
      updateButton: "Update password",
      updatingButton: "Updating...",
      minLengthError: "New password must be at least 6 characters.",
      mismatchError: "New passwords do not match.",
      loadKeysError: "Could not load encryption keys.",
      updateError: "Failed to update password.",
      incorrectOrFailed: "Current password is incorrect or update failed.",
      success: "Password updated and encryption key re-wrapped.",
    },
    privacy: {
      appLockTitle: "App lock",
      appLockDescription:
        "Prompts for your app lock password whenever you switch tabs, minimize, or reopen the app.",
      noteLockTitle: "Note lock",
      noteLockDescription:
        "Protect individual notes behind an extra password prompt.",
      passwordModeLabel: "Password mode",
      sharedModeTitle: "Same password",
      sharedModeDescription: "One password unlocks every locked note.",
      perNoteModeTitle: "Per-note password",
      perNoteModeDescription: "Set a separate password for each note.",
      setSharedPassword: "Set shared note password",
      changeSharedPassword: "Change shared note password",
      appLockEnabled: "App lock enabled.",
      appLockDisabled: "App lock disabled.",
      noteLockEnabled: "Note lock enabled.",
      noteLockDisabled: "Note lock disabled.",
      sharedPasswordSaved: "Shared note lock password saved.",
      sharedModeUpdated: "Locked notes will share one password.",
      perNoteModeUpdated: "Each locked note will use its own password.",
      savePreferencesError: "Failed to save preferences.",
      updateSettingError: "Failed to update setting.",
      updateModeError: "Failed to update mode.",
    },
    modals: {
      enableAppLockTitle: "Set app lock password",
      enableAppLockMessage:
        "Enter and confirm a password to lock CryptNotes when you switch away or reopen it.",
      disableAppLockTitle: "Disable app lock",
      disableAppLockMessage:
        "Enter your current app lock password to disable it.",
      disableAppLockAccountMessage:
        "Enter your account login password to disable app lock.",
      setSharedNoteLockTitle: "Set shared note lock password",
      setSharedNoteLockMessage:
        "Enter and confirm the password used to lock and unlock notes.",
      logoutAllTitle: "Sign out of all devices?",
      logoutAllMessage:
        "This revokes every active session across all browsers and devices, including this one.",
      logoutAllConfirm: "Logout everywhere",
      deleteAccountTitle: "Delete account permanently?",
      deleteAccountMessage:
        "Enter your account password to permanently delete your account and all notes. This cannot be undone.",
      deleteAccountConfirm: "Delete account",
      deleteAccountPasswordRequired:
        "Enter your account password to confirm deletion.",
      deleteAccountError: "Could not delete account.",
      enterPasswordRequired: "Please enter your password.",
      useAppLockInstead: "Use app lock password instead",
      forgotUseAccountPassword:
        "Forgot app lock password? Use account password",
      currentAppLockPlaceholder: "Current app lock password",
      accountPasswordPlaceholder: "Account password",
      enterPasswordPlaceholder: "Enter password",
      confirmPasswordPlaceholder: "Confirm password",
      genericError: "Something went wrong.",
    },
  },
} as const;
