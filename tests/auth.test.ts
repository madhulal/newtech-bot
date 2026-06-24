import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it } from "vitest";
import { credentialsAuthorize } from "../src/services/credentialsAuthorize";

const mockUser = {
  id: "user-1",
  email: "broker@newtech-demo.local",
  name: "Demo Broker",
  passwordHash: "",
};

function mockDb(rows: unknown[]) {
  return {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: () => Promise.resolve(rows),
        }),
      }),
    }),
  } as never;
}

describe("credentialsAuthorize", () => {
  beforeEach(async () => {
    mockUser.passwordHash = await bcrypt.hash("correct-password", 10);
  });

  it("returns the user for correct credentials", async () => {
    const result = await credentialsAuthorize(mockDb([mockUser]), {
      email: mockUser.email,
      password: "correct-password",
    });
    expect(result).toEqual({ id: mockUser.id, email: mockUser.email, name: mockUser.name });
  });

  it("returns null for an incorrect password", async () => {
    const result = await credentialsAuthorize(mockDb([mockUser]), {
      email: mockUser.email,
      password: "wrong-password",
    });
    expect(result).toBeNull();
  });

  it("returns null when no user matches the email", async () => {
    const result = await credentialsAuthorize(mockDb([]), {
      email: "nobody@example.com",
      password: "correct-password",
    });
    expect(result).toBeNull();
  });

  it("returns null for malformed input (fails Zod validation)", async () => {
    const result = await credentialsAuthorize(mockDb([mockUser]), {
      email: "not-an-email",
      password: "",
    });
    expect(result).toBeNull();
  });

  it("returns null when the user has no passwordHash (OAuth-only account)", async () => {
    const result = await credentialsAuthorize(mockDb([{ ...mockUser, passwordHash: null }]), {
      email: mockUser.email,
      password: "correct-password",
    });
    expect(result).toBeNull();
  });

  it("returns null when credentials are missing entirely", async () => {
    const result = await credentialsAuthorize(mockDb([mockUser]), undefined);
    expect(result).toBeNull();
  });
});
