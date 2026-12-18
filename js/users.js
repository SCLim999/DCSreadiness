// Staff accounts tab (admin only; the API refuses everyone else)
async function loadUsers() {
  try {
    const users = await apiGet(`${API}/users.php`);
    const tbody = document.querySelector("#userTable tbody");
    tbody.innerHTML = users.map(u => `
      <tr data-id="${u.id}">
        <td>${esc(u.username)}</td>
        <td>${esc(u.full_name)}</td>
        <td>
          <select class="user-role" aria-label="${esc(t("Role for", "角色：") + " " + u.username)}">
            ${Object.keys(ROLE_LABELS).map(r => `<option value="${r}" ${r === u.role ? "selected" : ""}>${esc(roleLabel(r))}</option>`).join("")}
          </select>
        </td>
        <td>${u.active ? t("Yes", "是") : t("No", "否")}</td>
        <td>
          <button type="button" class="btn-secondary user-toggle">${u.active ? t("Deactivate", "停用") : t("Activate", "启用")}</button>
          <button type="button" class="btn-secondary user-reset">${t("Reset password", "重置密码")}</button>
        </td>
      </tr>
    `).join("");

    tbody.querySelectorAll("tr").forEach(tr => {
      const id = Number(tr.dataset.id);
      const user = users.find(u => u.id === id);
      tr.querySelector(".user-role").addEventListener("change", e => updateUser({ id, role: e.target.value }));
      tr.querySelector(".user-toggle").addEventListener("click", () => updateUser({ id, active: !user.active }));
      tr.querySelector(".user-reset").addEventListener("click", () => {
        const password = prompt(t(`New password for ${user.username} (min 8 characters):`, `${user.username} 的新密码（至少 8 位）：`));
        if (password) updateUser({ id, password });
      });
    });
  } catch (e) { console.error(e); }
}

async function updateUser(body) {
  try {
    await apiSend(`${API}/users.php`, "PUT", body);
    if (body.password) alert(t("Password updated.", "密码已更新。"));
  } catch (e) {
    alert(t("Update failed: ", "更新失败：") + e.message);
  }
  loadUsers();
}

document.getElementById("userForm").addEventListener("submit", async e => {
  e.preventDefault();
  try {
    await apiSend(`${API}/users.php`, "POST", {
      username: document.getElementById("newUsername").value.trim(),
      full_name: document.getElementById("newFullName").value.trim(),
      role: document.getElementById("newRole").value,
      password: document.getElementById("newPassword").value,
    });
    e.target.reset();
    loadUsers();
  } catch (err) {
    alert(t("Failed to create account: ", "创建账号失败：") + err.message);
  }
});

authReady.then(() => { if (can("admin")) loadUsers(); }).catch(e => console.error(e));
window.addEventListener("dcs:langchange", () => { if (can("admin")) loadUsers(); });
