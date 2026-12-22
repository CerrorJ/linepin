#!/bin/bash
# 只在 GitHub 一次性托管机上切换用户钥匙串，不能用开发者的登录钥匙串做这个实验。
set -euo pipefail
# macOS Bash 3.2 对 [[ ... ]] 不可靠地触发 errexit，所有前置条件显式退出。
if [[ "${GITHUB_ACTIONS:-}" != true || "${LINEPIN_RUNNER_ENVIRONMENT:-}" != github-hosted ||
      "${RUNNER_OS:-}" != macOS || -z "${RUNNER_TEMP:-}" || ! -x "${WEFTPILOT_PACKAGED_EXE:-}" ]]; then
  echo "LINEPIN_HOSTED_MACOS_REQUIRED" >&2
  exit 2
fi

# security 输出每行一个加引号的路径。保留路径中的空格，不执行输出文本。
read_paths() {
  /usr/bin/security "$1" -d user | sed -E 's/^[[:space:]]*"//;s/"[[:space:]]*$//'
}
previous_default="$(read_paths default-keychain)"
previous_list="$(read_paths list-keychains)"
[[ -n "$previous_default" && -n "$previous_list" ]] || exit 1
original=()
while IFS= read -r entry; do
  original+=("$entry")
done <<< "$previous_list"

keychain="$RUNNER_TEMP/linepin-$(/usr/bin/uuidgen).keychain-db"
[[ ! -e "$keychain" ]] || exit 1
cleanup() {
  local result=$?
  if [[ -f "$keychain" ]]; then
    /usr/bin/security list-keychains -d user -s "${original[@]}" || result=1
    /usr/bin/security default-keychain -d user -s "$previous_default" || result=1
    /usr/bin/security delete-keychain "$keychain" || result=1
  fi
  exit "$result"
}
trap cleanup EXIT
password="$(/usr/bin/openssl rand -hex 32)"
/usr/bin/security create-keychain -p "$password" "$keychain"
/usr/bin/security set-keychain-settings -lut 3600 "$keychain"
/usr/bin/security unlock-keychain -p "$password" "$keychain"
unset password
/usr/bin/security list-keychains -d user -s "$keychain"
/usr/bin/security default-keychain -d user -s "$keychain"
[[ "$(read_paths default-keychain)" -ef "$keychain" ]] || exit 1

# 不写入预制凭据，不配置访问例外，由安装包自行创建系统条目。逐项输出失败，保留退出码。
pnpm exec tsx --tsconfig tsconfig.runtime.json --test --test-reporter=tap --test-concurrency=1 tests/e2e/*.test.ts
