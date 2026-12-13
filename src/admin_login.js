
import { API_BASE_URL } from "./api";

export async function adminLogin(email, password) {
  const response = await fetch(`${API_BASE_URL}/admin_login.php`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email: email.trim(), password }),
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(`The admin API returned an invalid response (HTTP ${response.status}).`);
  }

  if (!response.ok || !data || data.success !== true) {
    throw new Error(data?.message || `Admin login failed (HTTP ${response.status}).`);
  }

  if (data.role !== "admin") {
    throw new Error("You are not authorized to access the admin portal.");
  }

  return data;
}
