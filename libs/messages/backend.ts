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
} as const;
