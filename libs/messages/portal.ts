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
      logout: "Logout",
    },
    search: {
      notes: "Search in Notes",
      notebooks: "Search notebooks",
    },
    sections: {
      pinned: "Pinned",
      notes: "Notes",
      favorites: "Favorites",
      notebooks: "Notebooks",
      backToNotebooks: "← All Notebooks",
    },
    empty: {
      noNotebooks: "No notebooks yet.",
      noNotes: "No notes yet. Click + to create one.",
      editorPlaceholder:
        "Start typing here once TipTap / Excalidraw is wired up in Step 3...",
      editorToolbarNote: "Editor connects in Step 3",
      selectOrCreateHint:
        "Select a note from the list, or click the + button in the top bar to start writing immediately.",
      newNote: "New Note",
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
    },
    confirmDelete: {
      notebookTitle: "Delete notebook?",
      notebookMessage: (name: string) =>
        `Are you sure you want to delete "${name}"? Notebooks containing notes or sub-notebooks cannot be deleted.`,
      noteTitle: "Delete note?",
      noteMessage: (title: string) =>
        `Are you sure you want to delete "${title}"?`,
      confirmLabel: "Delete",
      cancelLabel: "Cancel",
    },
  },
} as const;
