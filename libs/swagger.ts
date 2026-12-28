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
    { name: "Notebooks", description: "Encrypted notebooks CRUD" },
    { name: "Notes", description: "Encrypted notes CRUD" },
    { name: "Note Blocks", description: "Encrypted note content blocks" },
  ],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "session",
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
          password: { type: "string", minLength: 10 },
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
          position: { type: "integer", minimum: 0 },
          deletedAt: { type: "string", format: "date-time", nullable: true },
          encryptionVersion: { type: "integer", minimum: 1 },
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
                    db: { type: "string" },
                    userCount: { type: "integer" },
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
        summary: "List all notebooks for current user",
        security: [{ cookieAuth: [] }],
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
        summary: "Delete a notebook (fails with 409 if it contains notes/sub-notebooks)",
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
        summary: "List non-deleted notes for current user",
        security: [{ cookieAuth: [] }],
        parameters: [
          {
            name: "notebookId",
            in: "query",
            required: false,
            schema: { type: "string", format: "uuid" },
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
