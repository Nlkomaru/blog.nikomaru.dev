/**
 * GitHub login が許可された執筆者リスト（カンマ区切り）に含まれるかを大文字小文字を無視して判定する。
 * 表示名やメールアドレスはユーザー側で変更できるため、認可判定には使用しない。
 */
export function isAllowedLogin(login: string | null | undefined, allowedUsers: string): boolean {
	if (!login) return false;
	const target = login.trim().toLowerCase();
	if (!target) return false;
	return allowedUsers.split(",").some((entry) => entry.trim().toLowerCase() === target);
}
