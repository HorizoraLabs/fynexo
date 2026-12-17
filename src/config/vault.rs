//! Encrypted local Password Vault & Chrome/Edge-compatible CSV import/export.
//!
//! Security model:
//! - Vault entries are stored in `fynexo_vault.enc.json` (never in `app.json` or `RuntimePayload`).
//! - Encrypted at rest with Encrypt-then-MAC (SHA-256 CTR + HMAC-SHA256).
//! - On Windows, the 32-byte master key is protected by the current user's DPAPI (`CryptProtectData`).
//! - On Android/Unix, the 32-byte master key is kept in a private profile-local keyfile.
//! - Passwords are never returned to external origins; autofill verifies the active tab host in Rust.

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

use super::base::{data_dir, now_unix_secs};

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct VaultEntry {
    pub id: String,
    pub origin: String,
    pub host: String,
    #[serde(default)]
    pub title: String,
    pub username: String,
    pub password: String,
    #[serde(default)]
    pub note: String,
    #[serde(default)]
    pub created_at: u64,
    #[serde(default)]
    pub updated_at: u64,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq, Eq)]
#[serde(default)]
pub struct AutofillProfile {
    pub id: String,
    pub label: String,
    pub full_name: String,
    pub email: String,
    pub phone: String,
    pub address: String,
    pub city: String,
    pub postal_code: String,
    pub country: String,
    pub updated_at: u64,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct AutofillProfileSummary {
    pub id: String,
    pub label: String,
    pub full_name: String,
    pub email: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct PasswordVault {
    pub entries: Vec<VaultEntry>,
    pub never_save_hosts: Vec<String>,
    pub profiles: Vec<AutofillProfile>,
}

/// Public summary item sent to the HUD chrome (never includes `password`).
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct VaultMatchSummary {
    pub id: String,
    pub host: String,
    pub title: String,
    pub username: String,
}

/// End-to-end encrypted vault envelope safe for untrusted Cloud Sync targets (WebDAV / GitHub Gist).
/// Derived with PBKDF2-HMAC-SHA256 + Encrypt-then-MAC (SHA-256 CTR + HMAC-SHA256).
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct EncryptedVaultBlob {
    pub version: u32,
    pub kdf_iters: u32,
    pub salt_b64: String,
    pub nonce_b64: String,
    pub ciphertext_b64: String,
    pub mac_b64: String,
}

#[derive(Serialize, Deserialize)]
struct EncryptedVaultFile {
    version: u32,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    dpapi_key_b64: String,
    nonce_b64: String,
    ciphertext_b64: String,
    mac_b64: String,
}

// ---------------------------------------------------------------------------
// Minimal FIPS 180-4 SHA-256 + RFC 2104 HMAC-SHA256 (zero external crates)
// ---------------------------------------------------------------------------

const SHA256_K: [u32; 64] = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

fn sha256(data: &[u8]) -> [u8; 32] {
    let mut h: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab,
        0x5be0cd19,
    ];
    let bit_len = (data.len() as u64).wrapping_mul(8);
    let mut msg = Vec::with_capacity(data.len() + 72);
    msg.extend_from_slice(data);
    msg.push(0x80);
    while (msg.len() % 64) != 56 {
        msg.push(0);
    }
    msg.extend_from_slice(&bit_len.to_be_bytes());

    let mut w = [0u32; 64];
    for chunk in msg.as_chunks::<64>().0 {
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                chunk[i * 4],
                chunk[i * 4 + 1],
                chunk[i * 4 + 2],
                chunk[i * 4 + 3],
            ]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16]
                .wrapping_add(s0)
                .wrapping_add(w[i - 7])
                .wrapping_add(s1);
        }
        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut hh] = h;
        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ ((!e) & g);
            let temp1 = hh
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(SHA256_K[i])
                .wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let temp2 = s0.wrapping_add(maj);

            hh = g;
            g = f;
            f = e;
            e = d.wrapping_add(temp1);
            d = c;
            c = b;
            b = a;
            a = temp1.wrapping_add(temp2);
        }
        h[0] = h[0].wrapping_add(a);
        h[1] = h[1].wrapping_add(b);
        h[2] = h[2].wrapping_add(c);
        h[3] = h[3].wrapping_add(d);
        h[4] = h[4].wrapping_add(e);
        h[5] = h[5].wrapping_add(f);
        h[6] = h[6].wrapping_add(g);
        h[7] = h[7].wrapping_add(hh);
    }

    let mut out = [0u8; 32];
    for (i, word) in h.iter().enumerate() {
        out[i * 4..i * 4 + 4].copy_from_slice(&word.to_be_bytes());
    }
    out
}

fn hmac_sha256(key: &[u8], data: &[u8]) -> [u8; 32] {
    let mut k_block = [0u8; 64];
    if key.len() > 64 {
        let digest = sha256(key);
        k_block[..32].copy_from_slice(&digest);
    } else {
        k_block[..key.len()].copy_from_slice(key);
    }
    let mut o_key_pad = [0x5cu8; 64];
    let mut i_key_pad = [0x36u8; 64];
    for i in 0..64 {
        o_key_pad[i] ^= k_block[i];
        i_key_pad[i] ^= k_block[i];
    }
    let mut inner = Vec::with_capacity(64 + data.len());
    inner.extend_from_slice(&i_key_pad);
    inner.extend_from_slice(data);
    let inner_hash = sha256(&inner);

    let mut outer = [0u8; 96];
    outer[..64].copy_from_slice(&o_key_pad);
    outer[64..].copy_from_slice(&inner_hash);
    sha256(&outer)
}

/// RFC 2898 PBKDF2-HMAC-SHA256 producing a 32-byte derived key.
fn pbkdf2_hmac_sha256(password: &[u8], salt: &[u8], iterations: u32) -> [u8; 32] {
    let iters = iterations.max(1);
    let mut salt_block = Vec::with_capacity(salt.len() + 4);
    salt_block.extend_from_slice(salt);
    salt_block.extend_from_slice(&1u32.to_be_bytes());
    let mut u = hmac_sha256(password, &salt_block);
    let mut out = u;
    for _ in 1..iters {
        u = hmac_sha256(password, &u);
        for i in 0..32 {
            out[i] ^= u[i];
        }
    }
    out
}

fn ct_eq_bytes(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    a.iter().zip(b.iter()).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}

fn encode_hex(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len() * 2);
    for &b in bytes {
        out.push_str(&format!("{:02x}", b));
    }
    out
}

fn decode_hex(s: &str) -> Option<Vec<u8>> {
    let s = s.trim();
    if !s.len().is_multiple_of(2) {
        return None;
    }
    let mut out = Vec::with_capacity(s.len() / 2);
    let bytes = s.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        let hi = (bytes[i] as char).to_digit(16)?;
        let lo = (bytes[i + 1] as char).to_digit(16)?;
        out.push(((hi << 4) | lo) as u8);
        i += 2;
    }
    Some(out)
}

/// Validates and hashes a 4–12 character Shield PIN using salted PBKDF2-HMAC-SHA256.
pub fn hash_shield_pin(raw_pin: &str) -> Option<String> {
    let pin = raw_pin.trim();
    if pin.len() < 4 || pin.len() > 12 || !pin.bytes().all(|b| b.is_ascii_alphanumeric()) {
        return None;
    }
    let mut salt = [0u8; 16];
    fill_random(&mut salt);
    let dk = pbkdf2_hmac_sha256(pin.as_bytes(), &salt, 100_000);
    Some(format!("v1:{}:{}", encode_hex(&salt), encode_hex(&dk)))
}

/// Verifies a candidate Shield PIN against a stored `"v1:<salt>:<dk>"` hash in constant time.
pub fn verify_shield_pin(raw_pin: &str, stored_hash: &str) -> bool {
    let pin = raw_pin.trim();
    if pin.is_empty() || stored_hash.trim().is_empty() {
        return false;
    }
    let mut parts = stored_hash.trim().split(':');
    let Some("v1") = parts.next() else {
        return false;
    };
    let (Some(salt_hex), Some(dk_hex), None) = (parts.next(), parts.next(), parts.next()) else {
        return false;
    };
    let (Some(salt), Some(expected_dk)) = (decode_hex(salt_hex), decode_hex(dk_hex)) else {
        return false;
    };
    if salt.len() != 16 || expected_dk.len() != 32 {
        return false;
    }
    let actual_dk = pbkdf2_hmac_sha256(pin.as_bytes(), &salt, 100_000);
    ct_eq_bytes(&actual_dk, &expected_dk)
}

fn fill_random(buf: &mut [u8]) {
    #[cfg(target_os = "windows")]
    {
        const BCRYPT_USE_SYSTEM_PREFERRED_RNG: u32 = 0x0000_0002;
        #[link(name = "bcrypt")]
        extern "system" {
            fn BCryptGenRandom(
                hAlgorithm: *mut core::ffi::c_void,
                pbBuffer: *mut u8,
                cbBuffer: u32,
                dwFlags: u32,
            ) -> i32;
        }
        let ok = unsafe {
            BCryptGenRandom(
                core::ptr::null_mut(),
                buf.as_mut_ptr(),
                buf.len() as u32,
                BCRYPT_USE_SYSTEM_PREFERRED_RNG,
            ) >= 0
        };
        if ok {
            return;
        }
    }
    #[cfg(unix)]
    {
        use std::io::Read;
        if let Ok(mut f) = fs::File::open("/dev/urandom") {
            if f.read_exact(buf).is_ok() {
                return;
            }
        }
    }
    // Deterministic fallback mixed with nanosecond clock & PID
    let mut seed = Vec::with_capacity(32);
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    seed.extend_from_slice(&nanos.to_le_bytes());
    seed.extend_from_slice(&std::process::id().to_le_bytes());
    let mut ctr: u32 = 0;
    let mut pos = 0;
    while pos < buf.len() {
        let mut blk = seed.clone();
        blk.extend_from_slice(&ctr.to_be_bytes());
        let d = sha256(&blk);
        let take = (buf.len() - pos).min(32);
        buf[pos..pos + take].copy_from_slice(&d[..take]);
        pos += take;
        ctr = ctr.wrapping_add(1);
    }
}

fn b64_encode(input: &[u8]) -> String {
    crate::app::sync::base64_encode(input)
}

fn b64_decode(input: &str) -> Result<Vec<u8>, String> {
    fn val(b: u8) -> Option<u8> {
        match b {
            b'A'..=b'Z' => Some(b - b'A'),
            b'a'..=b'z' => Some(b - b'a' + 26),
            b'0'..=b'9' => Some(b - b'0' + 52),
            b'+' => Some(62),
            b'/' => Some(63),
            _ => None,
        }
    }
    let clean: Vec<u8> = input
        .bytes()
        .filter(|b| !b.is_ascii_whitespace())
        .collect();
    if !clean.len().is_multiple_of(4) {
        return Err("Invalid base64 length".to_string());
    }
    let mut out = Vec::with_capacity((clean.len() / 4) * 3);
    for chunk in clean.as_chunks::<4>().0 {
        let a = val(chunk[0]).ok_or_else(|| "Invalid base64 char".to_string())?;
        let b = val(chunk[1]).ok_or_else(|| "Invalid base64 char".to_string())?;
        out.push((a << 2) | (b >> 4));
        if chunk[2] != b'=' {
            let c = val(chunk[2]).ok_or_else(|| "Invalid base64 char".to_string())?;
            out.push((b << 4) | (c >> 2));
            if chunk[3] != b'=' {
                let d = val(chunk[3]).ok_or_else(|| "Invalid base64 char".to_string())?;
                out.push((c << 6) | d);
            }
        }
    }
    Ok(out)
}

fn encrypt_etm(master_key: &[u8; 32], plaintext: &[u8]) -> ([u8; 16], Vec<u8>, [u8; 32]) {
    let mut nonce = [0u8; 16];
    fill_random(&mut nonce);
    let enc_key = hmac_sha256(master_key, b"fynexo-vault-enc-v1");
    let mac_key = hmac_sha256(master_key, b"fynexo-vault-mac-v1");

    let mut ciphertext = Vec::with_capacity(plaintext.len());
    let mut block_in = [0u8; 52];
    block_in[..32].copy_from_slice(&enc_key);
    block_in[32..48].copy_from_slice(&nonce);
    for (idx, chunk) in plaintext.chunks(32).enumerate() {
        block_in[48..52].copy_from_slice(&(idx as u32).to_be_bytes());
        let ks = sha256(&block_in);
        for (i, &b) in chunk.iter().enumerate() {
            ciphertext.push(b ^ ks[i]);
        }
    }
    let mut mac_input = Vec::with_capacity(16 + ciphertext.len());
    mac_input.extend_from_slice(&nonce);
    mac_input.extend_from_slice(&ciphertext);
    let tag = hmac_sha256(&mac_key, &mac_input);
    (nonce, ciphertext, tag)
}

fn decrypt_etm(
    master_key: &[u8; 32],
    nonce: &[u8],
    ciphertext: &[u8],
    expected_mac: &[u8],
) -> Result<Vec<u8>, String> {
    if nonce.len() != 16 || expected_mac.len() != 32 {
        return Err("Corrupted vault envelope".to_string());
    }
    let enc_key = hmac_sha256(master_key, b"fynexo-vault-enc-v1");
    let mac_key = hmac_sha256(master_key, b"fynexo-vault-mac-v1");

    let mut mac_input = Vec::with_capacity(16 + ciphertext.len());
    mac_input.extend_from_slice(nonce);
    mac_input.extend_from_slice(ciphertext);
    let actual_mac = hmac_sha256(&mac_key, &mac_input);
    if !ct_eq_bytes(&actual_mac, expected_mac) {
        return Err("Vault authentication failed".to_string());
    }

    let mut plaintext = Vec::with_capacity(ciphertext.len());
    let mut block_in = [0u8; 52];
    block_in[..32].copy_from_slice(&enc_key);
    block_in[32..48].copy_from_slice(nonce);
    for (idx, chunk) in ciphertext.chunks(32).enumerate() {
        block_in[48..52].copy_from_slice(&(idx as u32).to_be_bytes());
        let ks = sha256(&block_in);
        for (i, &b) in chunk.iter().enumerate() {
            plaintext.push(b ^ ks[i]);
        }
    }
    Ok(plaintext)
}

#[cfg(target_os = "windows")]
mod dpapi {
    use core::ffi::c_void;

    #[repr(C)]
    struct DataBlob {
        cb_data: u32,
        pb_data: *mut u8,
    }

    #[link(name = "crypt32")]
    extern "system" {
        fn CryptProtectData(
            p_data_in: *const DataBlob,
            sz_data_descr: *const u16,
            p_optional_entropy: *const DataBlob,
            pv_reserved: *mut c_void,
            p_prompt_struct: *mut c_void,
            dw_flags: u32,
            p_data_out: *mut DataBlob,
        ) -> i32;

        fn CryptUnprotectData(
            p_data_in: *const DataBlob,
            ppsz_data_descr: *mut *mut u16,
            p_optional_entropy: *const DataBlob,
            pv_reserved: *mut c_void,
            p_prompt_struct: *mut c_void,
            dw_flags: u32,
            p_data_out: *mut DataBlob,
        ) -> i32;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn LocalFree(h_mem: *mut c_void) -> *mut c_void;
    }

    const CRYPTPROTECT_UI_FORBIDDEN: u32 = 0x1;

    pub fn protect(plain: &[u8]) -> Result<Vec<u8>, String> {
        let mut copy = plain.to_vec();
        let in_blob = DataBlob {
            cb_data: copy.len() as u32,
            pb_data: copy.as_mut_ptr(),
        };
        let mut out_blob = DataBlob {
            cb_data: 0,
            pb_data: core::ptr::null_mut(),
        };
        let ok = unsafe {
            CryptProtectData(
                &in_blob,
                core::ptr::null(),
                core::ptr::null(),
                core::ptr::null_mut(),
                core::ptr::null_mut(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut out_blob,
            )
        };
        if ok == 0 || out_blob.pb_data.is_null() {
            return Err("DPAPI CryptProtectData failed".to_string());
        }
        let result = unsafe {
            core::slice::from_raw_parts(out_blob.pb_data, out_blob.cb_data as usize).to_vec()
        };
        unsafe {
            LocalFree(out_blob.pb_data.cast::<c_void>());
        }
        Ok(result)
    }

    pub fn unprotect(cipher: &[u8]) -> Result<Vec<u8>, String> {
        let mut copy = cipher.to_vec();
        let in_blob = DataBlob {
            cb_data: copy.len() as u32,
            pb_data: copy.as_mut_ptr(),
        };
        let mut out_blob = DataBlob {
            cb_data: 0,
            pb_data: core::ptr::null_mut(),
        };
        let ok = unsafe {
            CryptUnprotectData(
                &in_blob,
                core::ptr::null_mut(),
                core::ptr::null(),
                core::ptr::null_mut(),
                core::ptr::null_mut(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut out_blob,
            )
        };
        if ok == 0 || out_blob.pb_data.is_null() {
            return Err("DPAPI CryptUnprotectData failed".to_string());
        }
        let result = unsafe {
            core::slice::from_raw_parts(out_blob.pb_data, out_blob.cb_data as usize).to_vec()
        };
        unsafe {
            LocalFree(out_blob.pb_data.cast::<c_void>());
        }
        Ok(result)
    }
}

// ---------------------------------------------------------------------------
// Origin / Host Normalization & Strong Password Generator
// ---------------------------------------------------------------------------

pub fn normalize_vault_origin_and_host(raw: &str) -> Option<(String, String)> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    let lower = trimmed.to_ascii_lowercase();
    if lower.starts_with("fynexo://")
        || lower.starts_with("about:")
        || lower.starts_with("file:")
        || lower.starts_with("data:")
        || lower.starts_with("javascript:")
        || lower.starts_with("blob:")
    {
        return None;
    }
    let (scheme, rest) = if let Some(r) = trimmed.strip_prefix("https://") {
        ("https", r)
    } else if let Some(r) = trimmed.strip_prefix("http://") {
        ("http", r)
    } else if let Some(r) = lower.strip_prefix("https://") {
        ("https", &trimmed[trimmed.len() - r.len()..])
    } else if let Some(r) = lower.strip_prefix("http://") {
        ("http", &trimmed[trimmed.len() - r.len()..])
    } else {
        ("https", trimmed)
    };
    let authority = rest.split(['/', '?', '#']).next().unwrap_or("").trim();
    let authority_no_user = authority.rsplit('@').next().unwrap_or(authority);
    let host_raw = if let Some(after_open) = authority_no_user.strip_prefix('[') {
        after_open.split(']').next().unwrap_or("")
    } else {
        authority_no_user.split(':').next().unwrap_or("")
    }
    .trim()
    .to_ascii_lowercase();
    let host = host_raw.trim_start_matches("www.").trim_matches('.').to_string();
    if host.is_empty() || host.len() > 253 || host == "fynexo.localhost" {
        return None;
    }
    let origin = format!("{}://{}", scheme, authority_no_user.to_ascii_lowercase());
    Some((origin, host))
}

pub(crate) fn is_safe_autofill_url(raw_url: &str) -> bool {
    let lower = raw_url.trim().to_ascii_lowercase();
    if let Some(rest) = lower.strip_prefix("https://") {
        let authority = rest.split(['/', '\\', '?', '#']).next().unwrap_or("");
        return !authority.is_empty() && !authority.contains('@');
    }
    if let Some(rest) = lower.strip_prefix("http://") {
        let authority = rest.split(['/', '\\', '?', '#']).next().unwrap_or("");
        if authority.contains('@') {
            return false;
        }
        let host = if let Some(after_open) = authority.strip_prefix('[') {
            after_open.split(']').next().unwrap_or("")
        } else {
            authority.split(':').next().unwrap_or("")
        };
        if host == "localhost" || host == "::1" {
            return true;
        }
        if let Ok(v4) = host.parse::<std::net::Ipv4Addr>() {
            return v4.is_loopback() || v4.is_private();
        }
        return false;
    }
    false
}

/// Encrypt a single secret string for at-rest storage in `config.json` (Windows DPAPI).
/// Returns `"dpapi:<base64>"` on Windows, or original text if empty / non-Windows.
pub fn protect_secret_for_disk(plain: &str) -> String {
    let trimmed = plain.trim();
    if trimmed.is_empty() || trimmed.starts_with("dpapi:") {
        return trimmed.to_string();
    }
    #[cfg(target_os = "windows")]
    {
        if let Ok(blob) = dpapi::protect(trimmed.as_bytes()) {
            return format!("dpapi:{}", b64_encode(&blob));
        }
    }
    trimmed.to_string()
}

/// Decrypt a `"dpapi:<base64>"` secret loaded from `config.json` (passes legacy plaintext through).
pub fn unprotect_secret_from_disk(stored: &str) -> String {
    let trimmed = stored.trim();
    if let Some(b64) = trimmed.strip_prefix("dpapi:") {
        #[cfg(target_os = "windows")]
        {
            if let Ok(blob) = b64_decode(b64) {
                if let Ok(plain) = dpapi::unprotect(&blob) {
                    if let Ok(s) = String::from_utf8(plain) {
                        return s;
                    }
                }
            }
        }
        #[cfg(not(target_os = "windows"))]
        let _ = b64;
        return String::new();
    }
    trimmed.to_string()
}

/// Multi-tenant hosting platforms where subdomain credentials must NEVER cross tenant boundaries.
const MULTI_TENANT_HOSTING: &[&str] = &[
    "github.io",
    "gitlab.io",
    "pages.dev",
    "workers.dev",
    "vercel.app",
    "netlify.app",
    "herokuapp.com",
    "onrender.com",
    "fly.dev",
    "web.app",
    "firebaseapp.com",
    "appspot.com",
    "azurewebsites.net",
    "cloudfront.net",
    "amazonaws.com",
    "blogspot.com",
    "wordpress.com",
    "notion.site",
    "glitch.me",
    "replit.dev",
    "myshopify.com",
    "supabase.co",
    "railway.app",
];

/// Common 2-label public suffixes where the registrable root has 3 labels (e.g. `example.co.uk`).
const TWO_LABEL_PUBLIC_SUFFIXES: &[&str] = &[
    "co.uk",
    "org.uk",
    "ac.uk",
    "com.cn",
    "net.cn",
    "org.cn",
    "gov.cn",
    "edu.cn",
    "com.au",
    "co.jp",
    "ne.jp",
    "or.jp",
    "com.hk",
    "com.tw",
    "com.sg",
    "co.kr",
    "com.br",
    "co.in",
];

fn host_matches(entry_host: &str, page_host: &str) -> bool {
    let eh = entry_host.trim().to_ascii_lowercase();
    let ph = page_host.trim().to_ascii_lowercase();
    let eh = eh.trim_start_matches("www.").trim_end_matches('.');
    let ph = ph.trim_start_matches("www.").trim_end_matches('.');
    if eh.is_empty() || ph.is_empty() {
        return false;
    }
    if eh == ph {
        return true;
    }
    // Multi-tenant hosting platforms strictly require exact host match.
    if MULTI_TENANT_HOSTING
        .iter()
        .any(|&s| eh == s || eh.ends_with(&format!(".{}", s)) || ph == s || ph.ends_with(&format!(".{}", s)))
    {
        return false;
    }
    let eh_labels = eh.split('.').count();
    let is_two_label_psl = TWO_LABEL_PUBLIC_SUFFIXES
        .iter()
        .any(|&s| eh == s || eh.ends_with(&format!(".{}", s)));
    // Only allow a registrable root entry (`github.com` [2 labels] or `example.co.uk` [3 labels])
    // to match its subdomains; never match bare `co.uk` or leak subdomain credentials upward.
    let expected_root_labels = if is_two_label_psl { 3 } else { 2 };
    eh_labels == expected_root_labels && ph.ends_with(&format!(".{}", eh))
}

fn unbiased_random_index(bound: usize) -> usize {
    if bound <= 1 {
        return 0;
    }
    let limit = (256 / bound) * bound;
    let mut b = [0u8; 8];
    loop {
        fill_random(&mut b);
        for &byte in &b {
            if (byte as usize) < limit {
                return (byte as usize) % bound;
            }
        }
    }
}

pub fn generate_strong_password(len: usize, include_symbols: bool) -> String {
    let target_len = len.clamp(10, 64);
    const UPPER: &[u8] = b"ABCDEFGHJKLMNPQRSTUVWXYZ";
    const LOWER: &[u8] = b"abcdefghijkmnopqrstuvwxyz";
    const DIGITS: &[u8] = b"23456789";
    const SYMBOLS: &[u8] = b"!@#$%^&*-_=+?";

    let mut pool = Vec::with_capacity(UPPER.len() + LOWER.len() + DIGITS.len() + SYMBOLS.len());
    pool.extend_from_slice(UPPER);
    pool.extend_from_slice(LOWER);
    pool.extend_from_slice(DIGITS);
    if include_symbols {
        pool.extend_from_slice(SYMBOLS);
    }

    let mut chars = Vec::with_capacity(target_len);
    chars.push(UPPER[unbiased_random_index(UPPER.len())] as char);
    chars.push(LOWER[unbiased_random_index(LOWER.len())] as char);
    chars.push(DIGITS[unbiased_random_index(DIGITS.len())] as char);
    if include_symbols {
        chars.push(SYMBOLS[unbiased_random_index(SYMBOLS.len())] as char);
    }
    while chars.len() < target_len {
        chars.push(pool[unbiased_random_index(pool.len())] as char);
    }
    for i in (1..chars.len()).rev() {
        let j = unbiased_random_index(i + 1);
        chars.swap(i, j);
    }
    chars.into_iter().collect()
}

// ---------------------------------------------------------------------------
// Vault Persistence & Operations
// ---------------------------------------------------------------------------

impl PasswordVault {
    pub fn vault_path() -> PathBuf {
        data_dir().join("fynexo_vault.enc.json")
    }

    #[cfg(not(target_os = "windows"))]
    fn local_key_path() -> PathBuf {
        data_dir().join("fynexo_vault.key")
    }

    #[cfg(not(target_os = "windows"))]
    fn load_or_create_local_key() -> [u8; 32] {
        let kp = Self::local_key_path();
        if let Ok(bytes) = fs::read(&kp) {
            if bytes.len() == 32 {
                let mut key = [0u8; 32];
                key.copy_from_slice(&bytes);
                return key;
            }
        }
        let mut key = [0u8; 32];
        fill_random(&mut key);
        #[cfg(unix)]
        {
            use std::io::Write;
            use std::os::unix::fs::OpenOptionsExt;
            if let Some(parent) = kp.parent() {
                let _ = fs::create_dir_all(parent);
            }
            let tmp = kp.with_extension("key.tmp");
            let _ = fs::remove_file(&tmp);
            if let Ok(mut f) = fs::OpenOptions::new()
                .write(true)
                .create_new(true)
                .mode(0o600)
                .open(&tmp)
            {
                if f.write_all(&key).is_ok() {
                    let _ = f.sync_all();
                    let _ = fs::rename(&tmp, &kp);
                } else {
                    let _ = fs::remove_file(&tmp);
                }
            }
        }
        #[cfg(not(unix))]
        {
            let _ = crate::util::atomic_write(&kp, &key);
        }
        key
    }

    fn backup_corrupt_vault(path: &std::path::Path) {
        let bak = path.with_extension(format!("corrupt-{}.bak", crate::config::now_unix_secs()));
        let _ = fs::copy(path, &bak);
    }

    pub fn load() -> Self {
        let path = Self::vault_path();
        if !path.exists() {
            return Self::default();
        }
        let Ok(raw) = fs::read_to_string(&path) else {
            return Self::default();
        };
        let Ok(env) = serde_json::from_str::<EncryptedVaultFile>(&raw) else {
            Self::backup_corrupt_vault(&path);
            return Self::default();
        };
        let master_key: [u8; 32] = {
            #[cfg(target_os = "windows")]
            {
                let Ok(dpapi_blob) = b64_decode(&env.dpapi_key_b64) else {
                    Self::backup_corrupt_vault(&path);
                    return Self::default();
                };
                let Ok(key_bytes) = dpapi::unprotect(&dpapi_blob) else {
                    Self::backup_corrupt_vault(&path);
                    return Self::default();
                };
                if key_bytes.len() != 32 {
                    Self::backup_corrupt_vault(&path);
                    return Self::default();
                }
                let mut k = [0u8; 32];
                k.copy_from_slice(&key_bytes);
                k
            }
            #[cfg(not(target_os = "windows"))]
            {
                Self::load_or_create_local_key()
            }
        };
        let (Ok(nonce), Ok(ct), Ok(mac)) = (
            b64_decode(&env.nonce_b64),
            b64_decode(&env.ciphertext_b64),
            b64_decode(&env.mac_b64),
        ) else {
            Self::backup_corrupt_vault(&path);
            return Self::default();
        };
        let Ok(plain) = decrypt_etm(&master_key, &nonce, &ct, &mac) else {
            Self::backup_corrupt_vault(&path);
            return Self::default();
        };
        serde_json::from_slice::<PasswordVault>(&plain).unwrap_or_else(|_| {
            Self::backup_corrupt_vault(&path);
            Self::default()
        })
    }

    pub fn save(&self) -> Result<(), String> {
        let plain = serde_json::to_vec(self).map_err(|e| e.to_string())?;
        #[cfg(target_os = "windows")]
        let (master_key, dpapi_key_b64) = {
            let mut key = [0u8; 32];
            fill_random(&mut key);
            let protected = dpapi::protect(&key)?;
            (key, b64_encode(&protected))
        };
        #[cfg(not(target_os = "windows"))]
        let (master_key, dpapi_key_b64) = (Self::load_or_create_local_key(), String::new());

        let (nonce, ciphertext, mac) = encrypt_etm(&master_key, &plain);
        let env = EncryptedVaultFile {
            version: 1,
            dpapi_key_b64,
            nonce_b64: b64_encode(&nonce),
            ciphertext_b64: b64_encode(&ciphertext),
            mac_b64: b64_encode(&mac),
        };
        let json = serde_json::to_string_pretty(&env).map_err(|e| e.to_string())?;
        crate::util::atomic_write(Self::vault_path(), json.as_bytes())
            .map_err(|e| e.to_string())
    }

    pub fn is_never_saved(&self, host: &str) -> bool {
        let h = host.trim().to_ascii_lowercase();
        let h = h.trim_start_matches("www.");
        self.never_save_hosts.iter().any(|n| n == h)
    }

    pub fn add_never_save_host(&mut self, host: &str) -> bool {
        let Some((_, clean)) = normalize_vault_origin_and_host(host) else {
            return false;
        };
        if self.never_save_hosts.iter().any(|h| h == &clean) {
            return false;
        }
        self.never_save_hosts.push(clean);
        let _ = self.save();
        true
    }

    pub fn remove_never_save_host(&mut self, host: &str) -> bool {
        let clean = host.trim().to_ascii_lowercase();
        let clean = clean.trim_start_matches("www.");
        let prev = self.never_save_hosts.len();
        self.never_save_hosts.retain(|h| h != clean);
        if self.never_save_hosts.len() != prev {
            let _ = self.save();
            true
        } else {
            false
        }
    }

    pub fn upsert(
        &mut self,
        id_opt: Option<&str>,
        raw_origin: &str,
        title: &str,
        username: &str,
        password: &str,
        note: &str,
    ) -> Result<VaultEntry, String> {
        let (origin, host) = normalize_vault_origin_and_host(raw_origin)
            .ok_or_else(|| "Invalid site URL or domain".to_string())?;
        let user_clean = username.trim().to_string();
        if password.is_empty() {
            return Err("Password cannot be empty".to_string());
        }
        let title_clean = if title.trim().is_empty() {
            host.clone()
        } else {
            title.trim().chars().take(120).collect()
        };
        let note_clean: String = note.trim().chars().take(400).collect();
        let now = now_unix_secs();

        // Update by explicit ID or by matching (host, username)
        let pos = id_opt
            .filter(|id| !id.is_empty())
            .and_then(|id| self.entries.iter().position(|e| e.id == id))
            .or_else(|| {
                self.entries.iter().position(|e| {
                    e.host == host && e.username.eq_ignore_ascii_case(&user_clean)
                })
            });

        let entry = if let Some(idx) = pos {
            let e = &mut self.entries[idx];
            e.origin = origin;
            e.host = host.clone();
            e.title = title_clean;
            e.username = user_clean;
            e.password = password.to_string();
            e.note = note_clean;
            e.updated_at = now;
            e.clone()
        } else {
            let mut rnd = [0u8; 6];
            fill_random(&mut rnd);
            let id = format!(
                "pw-{}-{:02x}{:02x}{:02x}{:02x}{:02x}{:02x}",
                now, rnd[0], rnd[1], rnd[2], rnd[3], rnd[4], rnd[5]
            );
            let item = VaultEntry {
                id,
                origin,
                host: host.clone(),
                title: title_clean,
                username: user_clean,
                password: password.to_string(),
                note: note_clean,
                created_at: now,
                updated_at: now,
            };
            self.entries.insert(0, item.clone());
            item
        };
        // Remove host from never_save if user explicitly saved it
        self.never_save_hosts.retain(|h| h != &host);
        self.save()?;
        Ok(entry)
    }

    pub fn delete(&mut self, id: &str) -> bool {
        let prev = self.entries.len();
        self.entries.retain(|e| e.id != id);
        if self.entries.len() != prev {
            let _ = self.save();
            true
        } else {
            false
        }
    }

    /// Returns non-secret summaries matching a page URL (safe for HUD dropdown).
    pub fn match_summaries_for_url(&self, raw_url: &str) -> Vec<VaultMatchSummary> {
        if !is_safe_autofill_url(raw_url) {
            return Vec::new();
        }
        let Some((_, page_host)) = normalize_vault_origin_and_host(raw_url) else {
            return Vec::new();
        };
        self.entries
            .iter()
            .filter(|e| host_matches(&e.host, &page_host))
            .map(|e| VaultMatchSummary {
                id: e.id.clone(),
                host: e.host.clone(),
                title: e.title.clone(),
                username: e.username.clone(),
            })
            .collect()
    }

    /// Strict origin-verified lookup before filling into an active tab.
    pub fn get_verified_for_fill(&self, id: &str, active_tab_url: &str) -> Option<&VaultEntry> {
        if !is_safe_autofill_url(active_tab_url) {
            return None;
        }
        let (page_origin, page_host) = normalize_vault_origin_and_host(active_tab_url)?;
        let entry = self.entries.iter().find(|e| e.id == id)?;
        // Prevent HTTPS-to-HTTP credential downgrade
        if entry.origin.starts_with("https://") && page_origin.starts_with("http://") {
            return None;
        }
        if host_matches(&entry.host, &page_host) {
            Some(entry)
        } else {
            None
        }
    }

    /// Check whether a captured login is already saved identically, is an update, or is new.
    /// Returns `None` if suppressed (already identical or in never_save_hosts).
    pub fn classify_capture(
        &self,
        raw_url: &str,
        username: &str,
        password: &str,
    ) -> Option<(String, String, bool)> {
        if !is_safe_autofill_url(raw_url) || password.is_empty() {
            return None;
        }
        let (origin, host) = normalize_vault_origin_and_host(raw_url)?;
        if self.is_never_saved(&host) {
            return None;
        }
        let user_clean = username.trim();
        if let Some(existing) = self
            .entries
            .iter()
            .find(|e| e.host == host && e.username.eq_ignore_ascii_case(user_clean))
        {
            if existing.password == password {
                return None; // Already saved identically
            }
            return Some((origin, host, true)); // Update existing password
        }
        Some((origin, host, false)) // Brand new login
    }

    pub fn upsert_profile(&mut self, mut profile: AutofillProfile) -> Result<String, String> {
        profile.label = profile.label.trim().to_string();
        profile.full_name = profile.full_name.trim().to_string();
        profile.email = profile.email.trim().to_string();
        profile.phone = profile.phone.trim().to_string();
        profile.address = profile.address.trim().to_string();
        profile.city = profile.city.trim().to_string();
        profile.postal_code = profile.postal_code.trim().to_string();
        profile.country = profile.country.trim().to_string();
        if profile.full_name.is_empty()
            && profile.email.is_empty()
            && profile.phone.is_empty()
            && profile.address.is_empty()
        {
            return Err("Enter at least a name, email, phone, or address".to_string());
        }
        if profile.label.is_empty() {
            profile.label = if !profile.full_name.is_empty() {
                profile.full_name.clone()
            } else if !profile.email.is_empty() {
                profile.email.clone()
            } else {
                "Profile".to_string()
            };
        }
        let now = now_unix_secs();
        profile.updated_at = now;
        let id = if !profile.id.trim().is_empty() {
            profile.id.trim().to_string()
        } else {
            let mut rnd = [0u8; 8];
            fill_random(&mut rnd);
            format!(
                "pf_{:016x}",
                u64::from_le_bytes(rnd)
            )
        };
        profile.id = id.clone();
        if let Some(existing) = self.profiles.iter_mut().find(|p| p.id == id) {
            *existing = profile;
        } else {
            self.profiles.insert(0, profile);
        }
        self.save()?;
        Ok(id)
    }

    pub fn delete_profile(&mut self, id: &str) -> bool {
        let before = self.profiles.len();
        self.profiles.retain(|p| p.id != id);
        let changed = self.profiles.len() != before;
        if changed {
            let _ = self.save();
        }
        changed
    }

    pub fn profile_summaries(&self) -> Vec<AutofillProfileSummary> {
        self.profiles
            .iter()
            .map(|p| AutofillProfileSummary {
                id: p.id.clone(),
                label: p.label.clone(),
                full_name: p.full_name.clone(),
                email: p.email.clone(),
            })
            .collect()
    }

    pub fn get_profile(&self, id: &str) -> Option<&AutofillProfile> {
        self.profiles.iter().find(|p| p.id == id)
    }

    /// Import Chrome / Edge / Firefox / Bitwarden passwords CSV (RFC 4180).
    pub fn import_csv(&mut self, raw_csv: &str) -> Result<usize, String> {
        let text = raw_csv.strip_prefix('\u{feff}').unwrap_or(raw_csv);
        let rows = parse_csv_rows(text);
        if rows.len() < 2 {
            return Err("CSV has no password rows".to_string());
        }
        let headers: Vec<String> = rows[0]
            .iter()
            .map(|h| h.trim().to_ascii_lowercase())
            .collect();
        let idx_url = headers
            .iter()
            .position(|h| matches!(h.as_str(), "url" | "origin" | "login_uri" | "website"));
        let idx_user = headers
            .iter()
            .position(|h| matches!(h.as_str(), "username" | "login_username" | "user" | "email"));
        let idx_pass = headers
            .iter()
            .position(|h| matches!(h.as_str(), "password" | "login_password"));
        let idx_name = headers
            .iter()
            .position(|h| matches!(h.as_str(), "name" | "title"));
        let idx_note = headers
            .iter()
            .position(|h| matches!(h.as_str(), "note" | "notes"));

        let (Some(iu), Some(ip)) = (idx_url, idx_pass) else {
            return Err("CSV header must contain 'url' and 'password' columns".to_string());
        };

        let mut imported = 0usize;
        let now = now_unix_secs();
        for row in rows.iter().skip(1) {
            let url = row.get(iu).map(|s| s.trim()).unwrap_or("");
            let password = row.get(ip).map(|s| s.as_str()).unwrap_or("");
            if url.is_empty() || password.is_empty() {
                continue;
            }
            let Some((origin, host)) = normalize_vault_origin_and_host(url) else {
                continue;
            };
            let username = idx_user
                .and_then(|i| row.get(i))
                .map(|s| s.trim())
                .unwrap_or("")
                .to_string();
            let title = idx_name
                .and_then(|i| row.get(i))
                .map(|s| s.trim())
                .filter(|s| !s.is_empty())
                .unwrap_or(&host)
                .chars()
                .take(120)
                .collect::<String>();
            let note = idx_note
                .and_then(|i| row.get(i))
                .map(|s| s.trim())
                .unwrap_or("")
                .chars()
                .take(400)
                .collect::<String>();

            if let Some(existing) = self
                .entries
                .iter_mut()
                .find(|e| e.host == host && e.username.eq_ignore_ascii_case(&username))
            {
                existing.password = password.to_string();
                if !note.is_empty() {
                    existing.note = note;
                }
                existing.updated_at = now;
            } else {
                let mut rnd = [0u8; 6];
                fill_random(&mut rnd);
                self.entries.push(VaultEntry {
                    id: format!(
                        "pw-{}-{:02x}{:02x}{:02x}{:02x}{:02x}{:02x}",
                        now, rnd[0], rnd[1], rnd[2], rnd[3], rnd[4], rnd[5]
                    ),
                    origin,
                    host,
                    title,
                    username,
                    password: password.to_string(),
                    note,
                    created_at: now,
                    updated_at: now,
                });
            }
            imported += 1;
        }
        if imported > 0 {
            self.save()?;
        }
        Ok(imported)
    }

    /// Export vault in Chrome/Edge-compatible CSV format (`name,url,username,password,note`).
    /// Neutralizes Excel/Calc CSV formula injection in `name` and `note` without mutating passwords.
    pub fn export_csv(&self) -> String {
        fn esc(s: &str) -> String {
            if s.contains(',') || s.contains('"') || s.contains('\n') || s.contains('\r') {
                format!("\"{}\"", s.replace('"', "\"\""))
            } else {
                s.to_string()
            }
        }
        fn esc_formula_safe(s: &str) -> String {
            let trimmed_start = s.trim_start();
            let needs_guard = trimmed_start.starts_with('=')
                || trimmed_start.starts_with('+')
                || trimmed_start.starts_with('-')
                || trimmed_start.starts_with('@')
                || s.starts_with('\t')
                || s.starts_with('\r');
            if needs_guard {
                esc(&format!("'{}", s))
            } else {
                esc(s)
            }
        }
        let mut out = String::from("name,url,username,password,note\n");
        for e in &self.entries {
            out.push_str(&format!(
                "{},{},{},{},{}\n",
                esc_formula_safe(&e.title),
                esc(&e.origin),
                esc(&e.username),
                esc(&e.password),
                esc_formula_safe(&e.note)
            ));
        }
        out
    }

    /// Encrypt the entire vault into an end-to-end encrypted blob using the user's sync passphrase.
    /// Zero plaintext secrets are ever exposed in the returned JSON-serializable envelope.
    pub fn encrypt_for_cloud(&self, passphrase: &str) -> Result<EncryptedVaultBlob, String> {
        let pass = passphrase.trim();
        if pass.chars().count() < 6 {
            return Err("Sync passphrase must be at least 6 characters".to_string());
        }
        const KDF_ITERS: u32 = 100_000;
        let plain = serde_json::to_vec(self).map_err(|e| e.to_string())?;
        let mut salt = [0u8; 16];
        fill_random(&mut salt);
        let key = pbkdf2_hmac_sha256(pass.as_bytes(), &salt, KDF_ITERS);
        let (nonce, ciphertext, mac) = encrypt_etm(&key, &plain);
        Ok(EncryptedVaultBlob {
            version: 1,
            kdf_iters: KDF_ITERS,
            salt_b64: b64_encode(&salt),
            nonce_b64: b64_encode(&nonce),
            ciphertext_b64: b64_encode(&ciphertext),
            mac_b64: b64_encode(&mac),
        })
    }

    /// Decrypt an end-to-end encrypted cloud vault blob with the user's sync passphrase.
    pub fn decrypt_from_cloud(
        blob: &EncryptedVaultBlob,
        passphrase: &str,
    ) -> Result<PasswordVault, String> {
        let pass = passphrase.trim();
        if pass.is_empty() {
            return Err("Sync passphrase is required to decrypt cloud vault".to_string());
        }
        if !(10_000..=500_000).contains(&blob.kdf_iters) {
            return Err("Unsupported cloud vault KDF iteration count".to_string());
        }
        let salt = b64_decode(&blob.salt_b64)?;
        let nonce = b64_decode(&blob.nonce_b64)?;
        let ct = b64_decode(&blob.ciphertext_b64)?;
        let mac = b64_decode(&blob.mac_b64)?;
        if salt.len() < 16 {
            return Err("Invalid cloud vault salt".to_string());
        }
        let key = pbkdf2_hmac_sha256(pass.as_bytes(), &salt, blob.kdf_iters);
        let plain = decrypt_etm(&key, &nonce, &ct, &mac)
            .map_err(|_| "Wrong sync passphrase or corrupted cloud vault".to_string())?;
        serde_json::from_slice::<PasswordVault>(&plain)
            .map_err(|e| format!("Invalid decrypted vault data: {}", e))
    }

    /// Smart-merge a decrypted remote vault into local without losing newer local logins.
    /// Returns number of added or updated entries.
    pub fn merge_from(&mut self, remote: &PasswordVault) -> usize {
        let mut changed = 0usize;
        for r in &remote.entries {
            if r.host.trim().is_empty() || r.password.is_empty() {
                continue;
            }
            if let Some(local) = self
                .entries
                .iter_mut()
                .find(|e| e.host == r.host && e.username.eq_ignore_ascii_case(&r.username))
            {
                if r.updated_at > local.updated_at {
                    local.origin = r.origin.clone();
                    local.title = r.title.clone();
                    local.password = r.password.clone();
                    local.note = r.note.clone();
                    local.updated_at = r.updated_at;
                    changed += 1;
                }
            } else {
                self.entries.push(r.clone());
                changed += 1;
            }
        }
        for nh in &remote.never_save_hosts {
            let clean = nh.trim().to_ascii_lowercase();
            if !clean.is_empty() && !self.never_save_hosts.iter().any(|h| h == &clean) {
                self.never_save_hosts.push(clean);
                changed += 1;
            }
        }
        for rp in &remote.profiles {
            if rp.id.trim().is_empty() {
                continue;
            }
            if let Some(lp) = self.profiles.iter_mut().find(|p| p.id == rp.id) {
                if rp.updated_at > lp.updated_at {
                    *lp = rp.clone();
                    changed += 1;
                }
            } else {
                self.profiles.push(rp.clone());
                changed += 1;
            }
        }
        if changed > 0 {
            self.entries.sort_by_key(|a| std::cmp::Reverse(a.updated_at));
            self.profiles.sort_by_key(|a| std::cmp::Reverse(a.updated_at));
            let _ = self.save();
        }
        changed
    }
}

fn parse_csv_rows(text: &str) -> Vec<Vec<String>> {
    let mut rows = Vec::new();
    let mut row = Vec::new();
    let mut field = String::new();
    let mut chars = text.chars().peekable();
    let mut in_quotes = false;

    while let Some(c) = chars.next() {
        if in_quotes {
            if c == '"' {
                if chars.peek() == Some(&'"') {
                    chars.next();
                    field.push('"');
                } else {
                    in_quotes = false;
                }
            } else {
                field.push(c);
            }
        } else {
            match c {
                '"' if field.is_empty() => in_quotes = true,
                ',' => {
                    row.push(std::mem::take(&mut field));
                }
                '\r' => {
                    if chars.peek() == Some(&'\n') {
                        chars.next();
                    }
                    row.push(std::mem::take(&mut field));
                    if row.iter().any(|f| !f.trim().is_empty()) {
                        rows.push(std::mem::take(&mut row));
                    } else {
                        row.clear();
                    }
                }
                '\n' => {
                    row.push(std::mem::take(&mut field));
                    if row.iter().any(|f| !f.trim().is_empty()) {
                        rows.push(std::mem::take(&mut row));
                    } else {
                        row.clear();
                    }
                }
                _ => field.push(c),
            }
        }
    }
    if !field.is_empty() || !row.is_empty() {
        row.push(field);
        if row.iter().any(|f| !f.trim().is_empty()) {
            rows.push(row);
        }
    }
    rows
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn etm_encrypt_decrypt_roundtrip_and_tamper_detection() {
        let mut key = [0u8; 32];
        fill_random(&mut key);
        let msg = b"super-secret-vault-payload-12345";
        let (nonce, mut ct, mac) = encrypt_etm(&key, msg);
        let plain = decrypt_etm(&key, &nonce, &ct, &mac).unwrap();
        assert_eq!(plain, msg);

        // Tampering with ciphertext must fail authentication
        ct[0] ^= 0xff;
        assert!(decrypt_etm(&key, &nonce, &ct, &mac).is_err());
    }

    #[test]
    fn host_matching_prevents_suffix_spoofing() {
        assert!(host_matches("github.com", "github.com"));
        assert!(host_matches("github.com", "gist.github.com"));
        assert!(!host_matches("github.com", "evilgithub.com"));
        assert!(!host_matches("github.com", "github.com.evil.net"));
        // Subdomain credentials must never leak up to parent
        assert!(!host_matches("admin.corp.com", "corp.com"));
        // Multi-tenant suffixes require exact host match
        assert!(host_matches("alice.github.io", "alice.github.io"));
        assert!(!host_matches("alice.github.io", "bob.github.io"));
        assert!(!host_matches("github.io", "alice.github.io"));
        assert!(!host_matches("app.vercel.app", "vercel.app"));
        assert!(!host_matches("com.cn", "bank.com.cn"));
    }

    #[test]
    fn csv_export_neutralizes_formula_injection_without_altering_passwords() {
        let vault = PasswordVault {
            entries: vec![VaultEntry {
                id: "1".to_string(),
                origin: "https://example.com".to_string(),
                host: "example.com".to_string(),
                title: "=CMD|' /C calc'!A0".to_string(),
                username: "alice".to_string(),
                password: "=My+Pass-123@".to_string(),
                note: "+SUM(A1:A2)".to_string(),
                created_at: 0,
                updated_at: 0,
            }],
            never_save_hosts: Vec::new(),
            profiles: Vec::new(),
        };
        let csv = vault.export_csv();
        assert!(csv.contains("'=CMD|' /C calc'!A0"));
        assert!(csv.contains("'+SUM(A1:A2)"));
        // Password must stay exact so imports never break logins
        assert!(csv.contains(",=My+Pass-123@,"));
    }

    #[test]
    fn secret_disk_protection_roundtrip() {
        let token = "ghp_testSecretToken1234567890";
        let protected = protect_secret_for_disk(token);
        #[cfg(target_os = "windows")]
        assert!(protected.starts_with("dpapi:"));
        assert_eq!(unprotect_secret_from_disk(&protected), token);
        // Legacy plaintext passes through cleanly
        assert_eq!(unprotect_secret_from_disk("legacy-plain"), "legacy-plain");
    }

    #[test]
    fn pbkdf2_matches_rfc6070_sha256_vectors() {
        // RFC 7914 / standard test vector: PBKDF2-HMAC-SHA256("password", "salt", 1, 32)
        let dk1 = pbkdf2_hmac_sha256(b"password", b"salt", 1);
        let hex1: String = dk1.iter().map(|b| format!("{:02x}", b)).collect();
        assert_eq!(
            hex1,
            "120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b"
        );
        let dk2 = pbkdf2_hmac_sha256(b"password", b"salt", 2);
        let hex2: String = dk2.iter().map(|b| format!("{:02x}", b)).collect();
        assert_eq!(
            hex2,
            "ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43"
        );
    }

    #[test]
    fn cloud_e2ee_vault_roundtrip_rejects_wrong_passphrase_and_merges() {
        let mut v1 = PasswordVault::default();
        v1.entries.push(VaultEntry {
            id: "a".to_string(),
            origin: "https://github.com".to_string(),
            host: "github.com".to_string(),
            title: "GitHub".to_string(),
            username: "alice".to_string(),
            password: "UltraSecretPassword!99".to_string(),
            note: "".to_string(),
            created_at: 100,
            updated_at: 200,
        });
        let blob = v1.encrypt_for_cloud("my-strong-sync-passphrase").unwrap();
        let json = serde_json::to_string(&blob).unwrap();
        assert!(!json.contains("UltraSecretPassword"));
        assert!(!json.contains("github.com"));

        // Wrong passphrase must fail MAC authentication
        assert!(PasswordVault::decrypt_from_cloud(&blob, "wrong-passphrase").is_err());

        // Correct passphrase decrypts cleanly
        let dec = PasswordVault::decrypt_from_cloud(&blob, "my-strong-sync-passphrase").unwrap();
        assert_eq!(dec.entries.len(), 1);
        assert_eq!(dec.entries[0].password, "UltraSecretPassword!99");

        // Merge keeps newer entry and preserves other local logins
        let mut local = PasswordVault::default();
        local.entries.push(VaultEntry {
            id: "b".to_string(),
            origin: "https://github.com".to_string(),
            host: "github.com".to_string(),
            title: "GitHub".to_string(),
            username: "alice".to_string(),
            password: "OldPassword".to_string(),
            note: "".to_string(),
            created_at: 100,
            updated_at: 150,
        });
        let merged = local.merge_from(&dec);
        assert_eq!(merged, 1);
        assert_eq!(local.entries[0].password, "UltraSecretPassword!99");
    }

    #[test]
    fn csv_import_and_export_handle_quotes_and_commas() {
        let csv = "\u{feff}name,url,username,password,note\nGitHub,https://github.com/login,alice@example.com,\"p@ss,word\"\"123\",work\n";
        let rows = parse_csv_rows(csv.strip_prefix('\u{feff}').unwrap());
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[1][3], "p@ss,word\"123");
    }

    #[test]
    fn strong_password_generator_meets_complexity() {
        let p = generate_strong_password(18, true);
        assert_eq!(p.len(), 18);
        assert!(p.chars().any(|c| c.is_ascii_uppercase()));
        assert!(p.chars().any(|c| c.is_ascii_lowercase()));
        assert!(p.chars().any(|c| c.is_ascii_digit()));
        assert!(p.chars().any(|c| "!@#$%^&*-_=+?".contains(c)));
    }

    #[test]
    fn shield_pin_hash_and_verify_roundtrip() {
        assert!(hash_shield_pin("123").is_none()); // too short
        assert!(hash_shield_pin("1234567890123").is_none()); // too long
        assert!(hash_shield_pin("12 34").is_none()); // non-alphanumeric

        let h1 = hash_shield_pin("2580").expect("valid pin");
        let h2 = hash_shield_pin("2580").expect("valid pin");
        assert!(h1.starts_with("v1:"));
        assert_ne!(h1, h2); // distinct random salts
        assert!(verify_shield_pin("2580", &h1));
        assert!(!verify_shield_pin("2581", &h1));
        assert!(!verify_shield_pin("", &h1));
        assert!(!verify_shield_pin("2580", "invalid-format"));
    }

    #[test]
    fn two_label_psl_and_ipv6_normalization_work() {
        assert!(host_matches("example.co.uk", "login.example.co.uk"));
        assert!(!host_matches("co.uk", "example.co.uk"));
        assert!(host_matches("shop.com.cn", "pay.shop.com.cn"));
        assert!(is_safe_autofill_url("http://[::1]:8080/login"));
        let (origin, host) = normalize_vault_origin_and_host("http://[::1]:8080/login").expect("ipv6");
        assert_eq!(origin, "http://[::1]:8080");
        assert_eq!(host, "::1");
    }
}
