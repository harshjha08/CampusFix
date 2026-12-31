import {
    randomBytes,
    scrypt as scryptCallback,
    timingSafeEqual
} from "node:crypto";

import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);

// Generate password hash
export async function hashPassword(password) {
    const salt = randomBytes(16).toString("hex");

    const derivedKey = await scrypt(password, salt, 64);

    return `${salt}:${derivedKey.toString("hex")}`;
}

// Verify password
export async function verifyPassword(password, storedHash) {
    const [salt, key] = storedHash.split(":");

    if (!salt || !key) {
        return false;
    }

    const derivedKey = await scrypt(password, salt, 64);
    const storedKey = Buffer.from(key, "hex");

    if (storedKey.length !== derivedKey.length) {
        return false;
    }

    return timingSafeEqual(derivedKey, storedKey);
}