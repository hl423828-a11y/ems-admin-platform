import {
  DEFAULT_USER_PASSWORD,
  type LoginPayload,
  type LoginResult,
  type SafeUser,
  type UserAccount
} from '@/types/system'
import { formatNow, loadDb, saveDb, simulateDelay } from '@/mock/db'

function toSafeUser(user: UserAccount): SafeUser {
  const { password: _pwd, ...safe } = user
  return safe
}

export async function loginApi(payload: LoginPayload): Promise<LoginResult> {
  const db = loadDb()
  const username = payload.username.trim().toLowerCase()
  const target = db.users.find((u) => u.username.toLowerCase() === username)

  if (!target || target.password !== payload.password) {
    await simulateDelay(null, 240)
    throw new Error('账号或密码不正确，请重新输入')
  }

  if (target.status !== 1) {
    await simulateDelay(null, 180)
    throw new Error('该账号已被停用，请联系系统管理员')
  }

  const role = db.roles.find((r) => r.id === target.roleId)
  if (!role || role.status !== 1) {
    await simulateDelay(null, 180)
    throw new Error('该账号关联的角色已停用，无法登录')
  }

  target.lastLoginAt = formatNow()
  saveDb(db)

  const token = `ems_tok_${target.id}_${Date.now().toString(36)}`
  return simulateDelay({ token, user: toSafeUser(target) }, 260)
}

export async function changePasswordApi(
  userId: string,
  oldPassword: string,
  newPassword: string
): Promise<SafeUser> {
  const db = loadDb()
  const target = db.users.find((u) => u.id === userId)
  if (!target) {
    throw new Error('未找到当前用户信息')
  }
  if (target.password !== oldPassword) {
    throw new Error('原密码输入错误')
  }
  if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
    throw new Error('新密码需不少于 8 位，且同时包含字母和数字')
  }
  if (newPassword === DEFAULT_USER_PASSWORD) {
    throw new Error('新密码不能与系统默认密码相同')
  }
  if (newPassword === oldPassword) {
    throw new Error('新密码不能与原密码相同')
  }
  target.password = newPassword
  target.mustChangePassword = false
  saveDb(db)
  return simulateDelay(toSafeUser(target), 180)
}

export async function forceChangePasswordApi(
  userId: string,
  newPassword: string
): Promise<SafeUser> {
  const db = loadDb()
  const target = db.users.find((u) => u.id === userId)
  if (!target) {
    throw new Error('未找到当前用户信息')
  }
  if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
    throw new Error('新密码需不少于 8 位，且同时包含字母和数字')
  }
  if (newPassword === DEFAULT_USER_PASSWORD || newPassword === target.password) {
    throw new Error('新密码不能与初始密码或原密码相同')
  }
  target.password = newPassword
  target.mustChangePassword = false
  saveDb(db)
  return simulateDelay(toSafeUser(target), 180)
}

export interface UpdateProfilePayload {
  realName: string
  phone?: string
  email?: string
}

export async function updateProfileApi(
  userId: string,
  payload: UpdateProfilePayload
): Promise<SafeUser> {
  const db = loadDb()
  const target = db.users.find((u) => u.id === userId)
  if (!target) {
    throw new Error('未找到当前用户信息')
  }
  const realName = payload.realName.trim()
  if (!realName) {
    throw new Error('姓名不能为空')
  }
  target.realName = realName
  target.phone = payload.phone?.trim() || undefined
  target.email = payload.email?.trim() || undefined
  saveDb(db)
  return simulateDelay(toSafeUser(target), 180)
}
