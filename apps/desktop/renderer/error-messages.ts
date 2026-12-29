import { productErrors } from './product-errors'
import { humanErrors } from './human-errors'
import { feishuErrors } from './feishu-errors'
import { skillErrors } from './skill-errors'
import { backupErrors } from './english-backup'
import { ownerConfirmationErrors } from './english-owner-confirmation'
import { notificationErrors } from './english-settings-runtime'
import { scheduleErrors } from './english-schedules'
import { agentToolErrors } from './english-agent-tools'
import { completenessErrors } from './completeness-errors'
const messages: Record<string, [string, string]> = {
  ...notificationErrors,
  GIT_INSPECTION_FAILED: [
    'Git检查未完成或期间仓库发生变化，请核对仓库后重新检查。',
    'The Git check did not complete or the repository changed during it. Inspect the repository and check again.',
  ],
  CLI_INPUT_FAILED: [
    '执行输入未完整写入 CLI，本次执行失败；请核对日志和进程状态后再重试。',
    'The execution input was not fully written to the CLI. Check logs and process state before retrying.',
  ],
  CLI_CHECK_BUSY: [
    '该CLI已有检查或尚未确认结束的检查进程，请稍后重试并核对诊断。',
    'This CLI has an active check or an uncertain check process. Retry later and inspect diagnostics.',
  ],
  PREFLIGHT_CHANGED: [
    '预检后配置或执行条件已变化，请重新检查并确认。',
    'The configuration or execution conditions changed after the check. Check again and confirm.',
  ],
  ROLE_IDENTIFIER_TAKEN: [
    '角色标识已被使用，请选择另一个标识。',
    'This role identifier is already used. Choose another one.',
  ],
  ROLE_IDENTIFIER_IMMUTABLE: [
    '已保存的角色标识不能修改；可修改展示名称。',
    'A saved role identifier cannot change. You can edit its display name.',
  ],
  ...productErrors,
  ...humanErrors,
  ...feishuErrors,
  ...skillErrors,
  ...backupErrors,
  ...ownerConfirmationErrors,
  ...scheduleErrors,
  ...agentToolErrors,
  ...completenessErrors,
  PROJECT_SELECTION_STALE: [
    '仓库选择已失效，请重新选择文件夹。',
    'The folder selection expired. Choose the folder again.',
  ],
  PROJECT_SELECTION_BUSY: ['文件夹选择器已打开。', 'The folder picker is already open.'],
  GIT_ROOT_REQUIRED: [
    '此项目文件夹不是 Git 仓库，不能执行任务',
    'This project folder is not a Git repository, so tasks cannot run.',
  ],
  GIT_UNAVAILABLE: [
    '未找到 Git，请安装并重启应用',
    'Git was not found. Install Git and restart the app.',
  ],
  GIT_BRANCH_INVALID: [
    '默认分支无效或没有提交，请检查分支名称',
    'The default branch is invalid or has no commits. Check the branch name.',
  ],
  GIT_DIRTY: [
    '仓库存在未提交改动，请先保留并处理已有文件',
    'The repository has uncommitted changes. Preserve and resolve them before starting.',
  ],
  GIT_BASELINE_CHANGED: [
    '排队期间基准已改变，请创建新执行',
    'The baseline changed while queued. Create a new run.',
  ],
  STATE_UNCERTAIN: [
    '旧执行状态待确认，禁止自动重跑',
    'The previous process state is uncertain. Automatic retries are blocked.',
  ],
  VERSION_CONFLICT: ['数据已变化，请刷新后操作', 'Data changed. Refresh before trying again.'],
  BUILTIN_ROLE_FIXED: [
    '内置角色的配置固定，请复制为新角色后再修改',
    'Built-in roles cannot be changed. Copy one as a new role to edit it.',
  ],
  ROLE_ARCHIVED: [
    '该角色已删除，不能再执行或修改',
    'This role was deleted and can no longer run or be edited.',
  ],
  ROLE_IN_TEAM: [
    '该角色仍在团队中，请先从团队里移除',
    'This role is still in a team. Remove it from the team first.',
  ],
  ROLE_RUN_ACTIVE: [
    '该角色有正在执行的任务，结束后再删除',
    'This role has a run in progress. Delete it after the run ends.',
  ],
  CLI_DISCOVERY: [
    '未找到所选 CLI，请先安装并重启应用',
    'The selected CLI was not found. Install it, then restart the app.',
  ],
  IDEMPOTENCY_CONFLICT: [
    '同一命令键对应了不同内容',
    'The same command key was reused with different content.',
  ],
  VALIDATION_FAILED: ['输入格式或协议版本不兼容', 'Input or protocol version is incompatible.'],
  INPUT_INVALID: [
    '请检查必填项、内容长度与选项；内容不能只包含空格。',
    'Check required fields, length and selected options. Content cannot contain only spaces.',
  ],
  COMMAND_RESULT_UNCERTAIN: [
    '命令回执无法核对，请刷新并核对对象，不要重复创建。',
    'The command receipt could not be verified. Refresh and check the object before creating it again.',
  ],
  NOT_FOUND: ['对象不存在', 'The requested object does not exist.'],
  RUN_ACTIVE: ['当前执行尚未结束', 'The current run has not ended.'],
  TASK_ARCHIVED: ['对话已删除', 'This conversation has been deleted.'],
  TASK_ARCHIVE_LINKED: ['请从所属团队对话删除', 'Delete this from the parent team conversation.'],
  TASK_NOT_READY: [
    '任务尚不可执行，请先处理当前交付',
    'Review the current delivery before starting again.',
  ],
  STALE_RUN: ['请选择最新一次执行', 'Select the latest run.'],
  STALE_DELIVERY: ['旧交付不能改变当前执行', 'An old delivery cannot change the current run.'],
  DELIVERY_NOT_PENDING: [
    '交付已经处理或尚未就绪',
    'The delivery is already reviewed or is not ready.',
  ],
  REASON_REQUIRED: ['退回必须填写原因', 'A reason is required to return a delivery.'],
  CAPABILITY_UNSUPPORTED: [
    '当前配置包含尚不支持的能力',
    'This configuration includes an unsupported capability.',
  ],
  KERNEL_STOPPED: ['内核正在停止或已停止', 'The kernel is stopping or has stopped.'],
  INTERNAL_ERROR: [
    '操作未完成，请查看诊断；不要假定执行成功',
    'The operation did not complete. Check diagnostics before retrying.',
  ],
}

/** 协议错误按稳定代码翻译，避免把 Electron 包装通道或原始异常作为产品提示。 */
export const translateError = (text: string, english: boolean): string | undefined => {
  const code = text.match(/\b[A-Z][A-Z_]+\b/g)?.find((candidate) => messages[candidate])
  const pair = code ? messages[code] : undefined
  return pair ? `${code}: ${pair[english ? 1 : 0]}` : undefined
}
