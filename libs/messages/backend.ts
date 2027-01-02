export const BACKEND_MESSAGES = {
  common: {
    unauthorized: "Unauthorized",
    validationFailed: "Validation failed",
    internalServerError: "Internal server error",
  },
  auth: {
    invalidCredentials: "Invalid email or password",
    encryptionKeysNotFound: "Encryption keys not found for user",
    userAlreadyExists: "Username or email already exists",
    currentPasswordIncorrect: "Current password is incorrect",
    incorrectPassword: "Incorrect password",
    incorrectAccountPassword: "Incorrect account password",
  },
  preferences: {
    appLockPasswordRequired: "App lock password is required",
    currentAppLockPasswordRequired:
      "Current app lock password is required to disable app lock",
    incorrectAppLockPassword: "Incorrect app lock password",
    sharedNoteLockPasswordRequired: "Shared note lock password is required",
    incorrectNoteLockPassword: "Incorrect note lock password",
    noLockPasswordConfigured: "No lock password is configured",
  },
  notebooks: {
    notFound: "Notebook not found",
    parentNotFound: "Parent notebook not found",
    cannotBeOwnParent: "Notebook cannot be its own parent",
    deleteRestricted:
      "Cannot delete notebook while it still contains notes or sub-notebooks",
  },
  notes: {
    notFound: "Note not found",
    blockNotFound: "Note block not found",
  },
  validation: {
    namePairRequired: "nameCiphertext and nameNonce must be updated together",
    descriptionPairRequired:
      "descriptionCiphertext and descriptionNonce must both be set or both be null",
    titlePairRequired: "titleCiphertext and titleNonce must be updated together",
    contentPairRequired:
      "contentCiphertext and contentNonce must be updated together",
  },
  errors: {
    auth: {
      signup: "Signup error",
      login: "Login error",
      logout: "Logout error",
      logoutAll: "Logout all devices error",
      getEncryptionKeys: "Get encryption keys error",
      changePassword: "Change password error",
      deleteAccount: "Delete account error",
    },
    notebooks: {
      list: "List notebooks error",
      create: "Create notebook error",
      update: "Update notebook error",
      delete: "Delete notebook error",
    },
    notes: {
      list: "List notes error",
      get: "Get note error",
      create: "Create note error",
      update: "Update note error",
      delete: "Delete note error",
    },
    noteBlocks: {
      list: "List note blocks error",
      upsert: "Upsert note block error",
    },
    preferences: {
      get: "Get preferences error",
      update: "Update preferences error",
      verifyLock: "Verify lock error",
      resetAppLock: "Reset app lock error",
    },
  },
} as const;
