export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "CryptNotes API",
    version: "0.1.0",
    description:
      "End-to-end encrypted notes API (local-only Swagger documentation). All API routes are rate-limited to 20 requests per minute per IP.",
  },
  servers: [
    {
      url: "/",
      description: "Current local server",
    },
  ],
  tags: [
    { name: "Health", description: "Database & service health check" },
    { name: "Auth", description: "Authentication & session management" },
    { name: "Preferences", description: "User lock settings & workspace tab order" },
    { name: "Notebooks", description: "Encrypted notebooks CRUD" },
    { name: "Notes", description: "Encrypted notes CRUD" },
    { name: "Note Blocks", description: "Encrypted note content blocks" },
  ],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "cryptnotes_session",
        description: "HttpOnly session cookie set by /api/auth/login or /api/auth/signup",
      },
    },
    schemas: {
      ErrorResponse: {
        type: "object",
        properties: {
          error: { type: "string" },
          details: { type: "object", nullable: true },
        },
      },
      KdfParameters: {
        type: "object",
        required: ["memorySize", "iterations", "parallelism"],
        properties: {
          memorySize: { type: "integer", example: 65536 },
          iterations: { type: "integer", example: 3 },
          parallelism: { type: "integer", example: 1 },
        },
      },
      SignupRequest: {
        type: "object",
        required: [
          "username",
          "email",
          "password",
          "kdfSalt",
          "kdfParameters",
          "wrappedMasterKey",
          "wrapNonce",
        ],
        properties: {
          username: { type: "string", minLength: 3, maxLength: 50 },
          email: { type: "string", format: "email" },
          password: { type: "string", minLength: 6 },
          kdfSalt: { type: "string", format: "byte" },
          kdfParameters: { $ref: "#/components/schemas/KdfParameters" },
          wrappedMasterKey: { type: "string", format: "byte" },
          wrapNonce: { type: "string", format: "byte" },
        },
      },
      LoginRequest: {
        type: "object",
        required: ["username", "email", "password"],
        properties: {
          username: { type: "string" },
          email: { type: "string", format: "email" },
          password: { type: "string", minLength: 6 },
        },
      },
      UserSummary: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          username: { type: "string" },
          email: { type: "string", format: "email" },
        },
      },
      Notebook: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          parentId: { type: "string", format: "uuid", nullable: true },
          nameCiphertext: { type: "string" },
          nameNonce: { type: "string" },
          descriptionCiphertext: { type: "string", nullable: true },
          descriptionNonce: { type: "string", nullable: true },
          color: { type: "string", nullable: true },
          icon: { type: "string", nullable: true },
          isPinned: { type: "boolean" },
          position: { type: "integer" },
          deletedAt: { type: "string", format: "date-time", nullable: true },
          encryptionVersion: { type: "integer" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      CreateNotebookRequest: {
        type: "object",
        required: ["nameCiphertext", "nameNonce"],
        properties: {
          parentId: { type: "string", format: "uuid", nullable: true },
          nameCiphertext: { type: "string" },
          nameNonce: { type: "string" },
          descriptionCiphertext: { type: "string", nullable: true },
          descriptionNonce: { type: "string", nullable: true },
          color: { type: "string", maxLength: 50, nullable: true },
          icon: { type: "string", maxLength: 100, nullable: true },
          isPinned: { type: "boolean" },
          position: { type: "integer", minimum: 0 },
          encryptionVersion: { type: "integer", minimum: 1 },
        },
      },
      UpdateNotebookRequest: {
        type: "object",
        properties: {
          parentId: { type: "string", format: "uuid", nullable: true },
          nameCiphertext: { type: "string" },
          nameNonce: { type: "string" },
          descriptionCiphertext: { type: "string", nullable: true },
          descriptionNonce: { type: "string", nullable: true },
          color: { type: "string", maxLength: 50, nullable: true },
          icon: { type: "string", maxLength: 100, nullable: true },
          isPinned: { type: "boolean" },
          position: { type: "integer", minimum: 0 },
          deletedAt: { type: "string", format: "date-time", nullable: true },
          trashLinkedNotes: { type: "boolean" },
          encryptionVersion: { type: "integer", minimum: 1 },
        },
      },
      Note: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          notebookId: { type: "string", format: "uuid", nullable: true },
          titleCiphertext: { type: "string" },
          titleNonce: { type: "string" },
          isFavorite: { type: "boolean" },
          isPinned: { type: "boolean" },
          isArchived: { type: "boolean" },
          isReadonly: { type: "boolean" },
          isLocked: { type: "boolean" },
          position: { type: "integer" },
          encryptionVersion: { type: "integer" },
          deletedAt: { type: "string", format: "date-time", nullable: true },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      CreateNoteRequest: {
        type: "object",
        required: ["titleCiphertext", "titleNonce"],
        properties: {
          notebookId: { type: "string", format: "uuid", nullable: true },
          titleCiphertext: { type: "string" },
          titleNonce: { type: "string" },
          isFavorite: { type: "boolean" },
          isPinned: { type: "boolean" },
          isArchived: { type: "boolean" },
          isReadonly: { type: "boolean" },
          isLocked: { type: "boolean" },
          lockPassword: { type: "string", minLength: 6, maxLength: 200, nullable: true },
          position: { type: "integer", minimum: 0 },
          encryptionVersion: { type: "integer", minimum: 1 },
        },
      },
      UpdateNoteRequest: {
        type: "object",
        properties: {
          notebookId: { type: "string", format: "uuid", nullable: true },
          titleCiphertext: { type: "string" },
          titleNonce: { type: "string" },
          isFavorite: { type: "boolean" },
          isPinned: { type: "boolean" },
          isArchived: { type: "boolean" },
          isReadonly: { type: "boolean" },
          isLocked: { type: "boolean" },
          lockPassword: { type: "string", minLength: 6, maxLength: 200, nullable: true },
          position: { type: "integer", minimum: 0 },
          deletedAt: { type: "string", format: "date-time", nullable: true },
          encryptionVersion: { type: "integer", minimum: 1 },
        },
      },
      UserPreferences: {
        type: "object",
        properties: {
          appLockEnabled: { type: "boolean" },
          hasAppLockPassword: { type: "boolean" },
          noteLockEnabled: { type: "boolean" },
          noteLockMode: { type: "string", enum: ["shared", "per_note"] },
          hasSharedNoteLockPassword: { type: "boolean" },
          openTabIds: {
            type: "array",
            items: { type: "string", format: "uuid" },
          },
        },
      },
      UpdatePreferencesRequest: {
        type: "object",
        properties: {
          appLockEnabled: { type: "boolean" },
          appLockPassword: { type: "string", minLength: 6, maxLength: 200 },
          currentAppLockPassword: { type: "string", minLength: 6, maxLength: 200 },
          noteLockEnabled: { type: "boolean" },
          noteLockMode: { type: "string", enum: ["shared", "per_note"] },
          sharedNoteLockPassword: { type: "string", minLength: 6, maxLength: 200 },
          openTabIds: {
            type: "array",
            maxItems: 100,
            items: { type: "string", format: "uuid" },
          },
        },
      },
      VerifyLockPasswordRequest: {
        type: "object",
        required: ["scope", "password"],
        properties: {
          scope: { type: "string", enum: ["app", "note"] },
          password: { type: "string", minLength: 6, maxLength: 200 },
          noteId: { type: "string", format: "uuid" },
        },
      },
      ResetAppLockRequest: {
        type: "object",
        required: ["accountPassword"],
        properties: {
          accountPassword: { type: "string", minLength: 6 },
        },
      },
      ChangePasswordRequest: {
        type: "object",
        required: [
          "currentPassword",
          "newPassword",
          "kdfSalt",
          "kdfParameters",
          "wrappedMasterKey",
          "wrapNonce",
        ],
        properties: {
          currentPassword: { type: "string", minLength: 6 },
          newPassword: { type: "string", minLength: 6 },
          kdfSalt: { type: "string", format: "byte" },
          kdfParameters: { $ref: "#/components/schemas/KdfParameters" },
          wrappedMasterKey: { type: "string", format: "byte" },
          wrapNonce: { type: "string", format: "byte" },
        },
      },
      DeleteAccountRequest: {
        type: "object",
        required: ["password"],
        properties: {
          password: { type: "string", minLength: 6 },
        },
      },
      NoteBlock: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          noteId: { type: "string", format: "uuid" },
          type: {
            type: "string",
            enum: ["text", "drawing", "code", "image", "attachment", "other"],
          },
          contentCiphertext: { type: "string" },
          contentNonce: { type: "string" },
          position: { type: "integer" },
          encryptionVersion: { type: "integer" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      UpsertNoteBlockRequest: {
        type: "object",
        required: ["contentCiphertext", "contentNonce"],
        properties: {
          blockId: { type: "string", format: "uuid" },
          type: {
            type: "string",
            enum: ["text", "drawing", "code", "image", "attachment", "other"],
            default: "text",
          },
          contentCiphertext: { type: "string" },
          contentNonce: { type: "string" },
          position: { type: "integer", minimum: 0 },
          encryptionVersion: { type: "integer", minimum: 1 },
        },
      },
    },
  },
  paths: {
    "/api/health": {
      get: {
        tags: ["Health"],
        summary: "Database health check",
        responses: {
          "200": {
            description: "Database reachable",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    ok: { type: "boolean" },
                  },
                },
              },
            },
          },
          "500": { description: "Database connection error" },
        },
      },
    },
    "/api/auth/signup": {
      post: {
        tags: ["Auth"],
        summary: "Create user account and store wrapped encryption keys",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/SignupRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "Account created & session cookie set",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: { type: "boolean" },
                    user: { $ref: "#/components/schemas/UserSummary" },
                  },
                },
              },
            },
          },
          "400": { description: "Validation failed" },
          "409": { description: "User already exists" },
        },
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Authenticate user and return wrapped key metadata",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/LoginRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Authenticated & session cookie set",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: { type: "boolean" },
                    user: { $ref: "#/components/schemas/UserSummary" },
                    encryption: {
                      type: "object",
                      properties: {
                        kdfSalt: { type: "string" },
                        kdfParameters: {
                          $ref: "#/components/schemas/KdfParameters",
                        },
                        wrappedMasterKey: { type: "string" },
                        wrapNonce: { type: "string" },
                      },
                    },
                  },
                },
              },
            },
          },
          "400": { description: "Validation failed" },
          "401": { description: "Invalid credentials" },
        },
      },
    },
    "/api/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Clear current session cookie",
        responses: {
          "200": {
            description: "Logged out",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { status: { type: "boolean" } },
                },
              },
            },
          },
        },
      },
    },
    "/api/auth/logout-all": {
      post: {
        tags: ["Auth"],
        summary: "Revoke all active sessions for the current user (including this device)",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": {
            description: "All sessions revoked",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { status: { type: "boolean" } },
                },
              },
            },
          },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/api/auth/change-password": {
      get: {
        tags: ["Auth"],
        summary: "Get current wrapped master key metadata for client-side re-wrapping",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": {
            description: "Wrapped key metadata returned",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    encryption: {
                      type: "object",
                      properties: {
                        kdfSalt: { type: "string", format: "byte" },
                        kdfParameters: {
                          $ref: "#/components/schemas/KdfParameters",
                        },
                        wrappedMasterKey: { type: "string", format: "byte" },
                        wrapNonce: { type: "string", format: "byte" },
                      },
                    },
                  },
                },
              },
            },
          },
          "401": { description: "Unauthorized" },
          "500": { description: "Encryption keys not found" },
        },
      },
      post: {
        tags: ["Auth"],
        summary: "Change account password and atomically update re-wrapped master key",
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ChangePasswordRequest" },
            },
          },
        },
        responses: {
          "200": { description: "Password and encryption keys updated" },
          "400": { description: "Validation failed" },
          "401": { description: "Unauthorized or current password incorrect" },
        },
      },
    },
    "/api/auth/delete-account": {
      post: {
        tags: ["Auth"],
        summary: "Permanently delete account and all user data (cascading)",
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/DeleteAccountRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Account deleted and session cleared",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { deleted: { type: "boolean" } },
                },
              },
            },
          },
          "400": { description: "Validation failed" },
          "401": { description: "Unauthorized or incorrect password" },
        },
      },
    },
    "/api/preferences": {
      get: {
        tags: ["Preferences"],
        summary: "Get current user preferences (app lock, note lock, open tab order)",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": {
            description: "User preferences",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    preferences: {
                      $ref: "#/components/schemas/UserPreferences",
                    },
                  },
                },
              },
            },
          },
          "401": { description: "Unauthorized" },
        },
      },
      patch: {
        tags: ["Preferences"],
        summary: "Update user preferences (hashing lock passwords with Argon2id)",
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdatePreferencesRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Updated preferences",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    preferences: {
                      $ref: "#/components/schemas/UserPreferences",
                    },
                  },
                },
              },
            },
          },
          "400": { description: "Validation failed or missing required password" },
          "401": { description: "Unauthorized or incorrect app lock password" },
        },
      },
    },
    "/api/preferences/verify-lock": {
      post: {
        tags: ["Preferences"],
        summary: "Verify an app lock or note lock password",
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/VerifyLockPasswordRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Password valid",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { valid: { type: "boolean" } },
                },
              },
            },
          },
          "400": { description: "Validation failed or no lock password configured" },
          "401": { description: "Unauthorized or incorrect password" },
          "404": { description: "Note not found" },
        },
      },
    },
    "/api/preferences/reset-app-lock": {
      post: {
        tags: ["Preferences"],
        summary: "Disable and reset app lock using account login password",
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ResetAppLockRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "App lock reset and disabled",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { status: { type: "boolean" } },
                },
              },
            },
          },
          "400": { description: "Validation failed" },
          "401": { description: "Unauthorized or incorrect account password" },
        },
      },
    },
    "/api/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Get current authenticated session",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": { description: "Authenticated user session" },
          "401": { description: "Not authenticated" },
        },
      },
    },
    "/api/notebooks": {
      get: {
        tags: ["Notebooks"],
        summary: "List active or soft-deleted notebooks for current user",
        security: [{ cookieAuth: [] }],
        parameters: [
          {
            name: "trashed",
            in: "query",
            required: false,
            schema: { type: "boolean" },
            description: "Set to true to list soft-deleted notebooks in Bin",
          },
        ],
        responses: {
          "200": {
            description: "List of encrypted notebooks",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    notebooks: {
                      type: "array",
                      items: { $ref: "#/components/schemas/Notebook" },
                    },
                  },
                },
              },
            },
          },
          "401": { description: "Unauthorized" },
        },
      },
      post: {
        tags: ["Notebooks"],
        summary: "Create a new encrypted notebook",
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateNotebookRequest" },
            },
          },
        },
        responses: {
          "201": { description: "Notebook created" },
          "400": { description: "Validation failed" },
          "401": { description: "Unauthorized" },
          "404": { description: "Parent notebook not found" },
        },
      },
    },
    "/api/notebooks/{id}": {
      patch: {
        tags: ["Notebooks"],
        summary: "Update a notebook",
        security: [{ cookieAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateNotebookRequest" },
            },
          },
        },
        responses: {
          "200": { description: "Notebook updated" },
          "400": { description: "Validation failed" },
          "401": { description: "Unauthorized" },
          "404": { description: "Notebook not found" },
        },
      },
      delete: {
        tags: ["Notebooks"],
        summary: "Permanently delete a notebook with configurable linked-note action",
        security: [{ cookieAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
          {
            name: "notesAction",
            in: "query",
            required: false,
            schema: { type: "string", enum: ["unassign", "trash", "delete"] },
            description: "How to handle notes linked to this notebook (default: unassign)",
          },
        ],
        responses: {
          "200": { description: "Notebook deleted" },
          "401": { description: "Unauthorized" },
          "404": { description: "Notebook not found" },
          "409": { description: "Notebook not empty" },
        },
      },
    },
    "/api/notes": {
      get: {
        tags: ["Notes"],
        summary: "List active or soft-deleted notes for current user",
        security: [{ cookieAuth: [] }],
        parameters: [
          {
            name: "notebookId",
            in: "query",
            required: false,
            schema: { type: "string", format: "uuid" },
          },
          {
            name: "trashed",
            in: "query",
            required: false,
            schema: { type: "boolean" },
            description: "Set to true to list soft-deleted notes in Bin",
          },
        ],
        responses: {
          "200": {
            description: "List of encrypted notes",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    notes: {
                      type: "array",
                      items: { $ref: "#/components/schemas/Note" },
                    },
                  },
                },
              },
            },
          },
          "401": { description: "Unauthorized" },
        },
      },
      post: {
        tags: ["Notes"],
        summary: "Create a new encrypted note",
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateNoteRequest" },
            },
          },
        },
        responses: {
          "201": { description: "Note created" },
          "400": { description: "Validation failed" },
          "401": { description: "Unauthorized" },
          "404": { description: "Notebook not found" },
        },
      },
    },
    "/api/notes/{id}": {
      get: {
        tags: ["Notes"],
        summary: "Get a single note by ID",
        security: [{ cookieAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": { description: "Note found" },
          "401": { description: "Unauthorized" },
          "404": { description: "Note not found" },
        },
      },
      patch: {
        tags: ["Notes"],
        summary: "Update note metadata, title, flags, or soft-delete",
        security: [{ cookieAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateNoteRequest" },
            },
          },
        },
        responses: {
          "200": { description: "Note updated" },
          "400": { description: "Validation failed" },
          "401": { description: "Unauthorized" },
          "404": { description: "Note or notebook not found" },
        },
      },
      delete: {
        tags: ["Notes"],
        summary: "Permanently delete a note",
        security: [{ cookieAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": { description: "Note deleted" },
          "401": { description: "Unauthorized" },
          "404": { description: "Note not found" },
        },
      },
    },
    "/api/notes/{id}/blocks": {
      get: {
        tags: ["Note Blocks"],
        summary: "List encrypted content blocks for a note",
        security: [{ cookieAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": {
            description: "List of encrypted note blocks",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    blocks: {
                      type: "array",
                      items: { $ref: "#/components/schemas/NoteBlock" },
                    },
                  },
                },
              },
            },
          },
          "401": { description: "Unauthorized" },
          "404": { description: "Note not found" },
        },
      },
      put: {
        tags: ["Note Blocks"],
        summary: "Create or update an encrypted content block for a note",
        security: [{ cookieAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpsertNoteBlockRequest" },
            },
          },
        },
        responses: {
          "200": { description: "Block saved" },
          "400": { description: "Validation failed" },
          "401": { description: "Unauthorized" },
          "404": { description: "Note or block not found" },
        },
      },
    },
  },
} as const;
