"use server"

export async function updateUserAccess(formData) {
  const data = {
    userId: formData.get("userId"),
    name: formData.get("name"),
    email: formData.get("email"),
    role: formData.get("role"),
    status: formData.get("status"),
    source: formData.get("source"),
  }
  console.log("[updateUserAccess]", data)
}
