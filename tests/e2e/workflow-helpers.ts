import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, realpath, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, dirname, basename } from 'node:path'
import { existsSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { _electron as electron, type ElectronApplication, type Page } from 'playwright'
import type {} from '../../apps/desktop/renderer/desktop-api'
import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { openRoleEditor, goRoleStep, saveRoleEditor, waitRoleCard } from './role-helpers'
import { prepareElectronTest } from './electron-test-session'
import { holdExecution } from './execution-guard'
import { placeholderCli } from './placeholder-cli'

/** 并行运行时窗口会互相遮挡；Windows 上被遮挡的页面会暂停绘制，使等待与点击偶发超时。 */
const unthrottled = [
  '--disable-features=CalculateNativeWinOcclusion',
  '--disable-backgrounding-occluded-windows',
]

/**
 * 默认拦住执行并使用占位 CLI，CI 与装有 CLI 的开发机走同一条路径；
 * 只有以环境变量显式开启的真实 CLI 用例才使用 launchWithCli。
 */
export const launch = async (data: string, env: NodeJS.ProcessEnv = {}) => {
  const application = await launchWithCli(data, {
    ...(await placeholderCli(dirname(data))),
    ...env,
  })
  await holdExecution(application)
  return application
}

export const launchWithCli = async (data: string, env: NodeJS.ProcessEnv = {}) => {
  const executablePath = process.env.WEFTPILOT_PACKAGED_EXE
  const application = await electron.launch({
    ...(executablePath ? { executablePath, args: unthrottled } : { args: [...unthrottled, '.'] }),
    env: { ...process.env, ...env, WEFTPILOT_TEST_DATA: data },
  })
  return prepareElectronTest(application)
}

export const quit = async (application: ElectronApplication) => {
  const child = application.process()
  const closed = new Promise<void>((resolve) => application.once('close', resolve))
  const exited =
    child.exitCode !== null || child.signalCode !== null
      ? Promise.resolve()
      : new Promise<void>((resolve) => child.once('exit', () => resolve()))
  try {
    await application.evaluate(({ Menu }) => {
      const item = Menu.getApplicationMenu()?.getMenuItemById('quit')
      if (!item) throw new Error('TEST_QUIT_MENU_UNAVAILABLE')
      // 先返回控制RPC，再触发原生菜单，避免will-quit释放调试器抢走本次响应。
      setImmediate(() => item.click())
    })
  } catch (error) {
    // macOS可能先退出主进程、后丢失evaluate响应；只有实际关闭及exit 0才接受这种传输竞态。
    if (!(error instanceof Error) || !error.message.includes('Execution context was destroyed'))
      throw error
  }
  await closed
  await exited
  // 崩溃时 exitCode 为 null，只有信号名能说明原因。
  assert.equal(
    child.exitCode,
    0,
    `原生退出必须等待实际进程exit 0；传输断开不能当作成功（信号 ${child.signalCode ?? '无'}）`,
  )
}

export const snapshot = async (page: Page): Promise<WorkspaceSnapshot> => {
  const state = await page.evaluate(() => window.weftpilot?.workflow.snapshot())
  assert.ok(state)
  return state as WorkspaceSnapshot
}

/** 在 Node 侧等待异步 IPC；waitForFunction 将 Promise 本身视为真，不能用于业务完成判定。 */
export const waitForSnapshot = async (options: {
  page: Page
  predicate: (state: WorkspaceSnapshot) => boolean
  timeout: number
  restoring?: boolean
}): Promise<WorkspaceSnapshot> => {
  const deadline = Date.now() + options.timeout
  while (Date.now() < deadline) {
    try {
      const state = await snapshot(options.page)
      if (options.predicate(state)) return state
    } catch (error) {
      const switching = /MAINTENANCE_BUSY|Execution context was destroyed/.test(String(error))
      if (!options.restoring || !switching) throw error
    }
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
  throw new Error('WORKSPACE_STATE_TIMEOUT')
}

/** 升级前的角色试运行不算用户任务；原始 snapshot 仍保留完整记录。 */
export const businessSnapshot = async (page: Page): Promise<WorkspaceSnapshot> => {
  const state = await snapshot(page)
  const runs = state.runs.filter((run) => run.purpose !== 'role_trial')
  return {
    ...state,
    runs,
    tasks: state.tasks.filter((task) => task.purpose !== 'role_trial'),
    deliveries: state.deliveries.filter((delivery) =>
      runs.some((run) => run.id === delivery.runId),
    ),
  }
}

export const createFixture = async () => {
  // runner的TEMP可能是Windows短路径或macOS /var别名；内核持久化的是真实路径。
  const directory = await realpath(await mkdtemp(join(tmpdir(), '纬舟 workflow ')))
  // TEMP别名回归会在创建后恢复环境变量；清理范围必须固定为本次实际创建的父目录。
  const parentDirectory = dirname(directory)
  const repository = join(directory, '测试 repository #')
  await mkdir(repository)
  const git = (...args: string[]) => execFileSync('git', args, { cwd: repository, stdio: 'ignore' })
  git('init', '-b', 'main')
  // Git for Windows 默认检出时改写换行，CI 机器也没有提交身份；合并用例依赖这两项，由夹具固定。
  await mkdir(join(repository, '.git', 'info'), { recursive: true })
  await writeFile(join(repository, '.git', 'info', 'attributes'), '* -text\n')
  git('config', 'user.name', 'Linepin Test')
  git('config', 'user.email', 'test@linepin.invalid')
  git('commit', '--allow-empty', '-m', 'baseline')
  return {
    directory,
    repository,
    data: join(directory, 'app-data'),
    cleanup: () => cleanupFixture(directory, parentDirectory),
  }
}

export const configure = async (
  application: ElectronApplication,
  repository: string,
  options: { projectName?: string } = {},
) => {
  const page = await application.firstWindow()
  // 仅替代系统目录选择；业务创建、协议、数据库、Git 与执行器全部使用真实实现。
  await application.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
  }, repository)
  await page.locator('.sidebar-projects-link').click()
  await page.getByRole('button', { name: '新建项目', exact: true }).click()
  const project = page.getByRole('dialog', { name: '新建项目', exact: true })
  const name = options.projectName ?? '合成测试项目'
  await project.getByRole('button', { name: '选择文件夹', exact: true }).click()
  await project.getByText(repository, { exact: true }).waitFor()
  await project.getByLabel('项目名称', { exact: true }).fill(name)
  await project.getByRole('button', { name: '创建项目', exact: true }).click()
  await page.getByRole('main').getByRole('heading', { name, exact: true }).waitFor()
  await page.locator('.primary-navigation [data-page="roles"]').click()
  await openRoleEditor(page)
  await page.getByLabel('角色名称', { exact: true }).fill('测试开发者')
  await page
    .getByLabel('职责', { exact: true })
    .fill('仅操作本任务的隔离工作目录；不访问网络或其他目录。')
  await goRoleStep(page, 1)
  await page.getByRole('combobox', { name: '默认 CLI', exact: true }).selectOption('codex')
  await page.getByLabel('允许角色做什么').selectOption('workspace-write')
  await saveRoleEditor(page)
  await waitRoleCard(page, '测试开发者', 1)
  return page
}

const cleanupFixture = async (directory: string, parentDirectory: string): Promise<void> => {
  const verified = await realpath(directory)
  if (
    verified !== directory ||
    dirname(verified) !== parentDirectory ||
    !basename(verified).startsWith('纬舟 workflow ')
  )
    throw new Error('拒绝清理非本测试拥有的Temp目录')
  const path = join(directory, 'app-data/kernel/kernel.sqlite')
  if (existsSync(path)) {
    const database = new DatabaseSync(path, { readOnly: true })
    try {
      const unconfirmed = database
        .prepare('SELECT data FROM runs')
        .all()
        .some((row) =>
          ['active', 'uncertain'].includes(
            (JSON.parse(String(row.data)) as { processState: string }).processState,
          ),
        )
      if (unconfirmed) {
        console.warn('保留尚未确认结束的隔离测试数据：', directory)
        return
      }
    } finally {
      database.close()
    }
  }
  // Windows退出后的词典文件可能短时仍被占用；只有限重试文件清理，不杀进程或吞掉失败。
  await rm(verified, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
}

export const createTask = async (
  page: Page,
  goal: string,
  title = '验证真实闭环',
  criteria = 'hello.txt 内容恰好为 WEFTPILOT_M1_OK 和换行，不提交、不推送。',
) => {
  const form = await openTaskComposer(page)
  // 新对话只有一个输入框：首行即任务名称，验收要求写进消息正文。
  await form.getByLabel('任务目标', { exact: true }).fill(conversationText(title, goal, criteria))
  await page.getByRole('button', { name: '发送', exact: true }).click()
  // 发送即执行：等待原位检查结束（启动或出现阻塞卡片），由调用方断言结果。
  await page
    .locator('.inline-launch-progress')
    .waitFor({ state: 'attached' })
    .catch(() => undefined)
  await page.locator('.inline-launch-progress').waitFor({ state: 'detached', timeout: 60000 })
}

/** 点侧栏项目名即开始该项目的新对话；没有侧栏项目时从项目目录的卡片进入。 */
export const openProjectComposer = async (page: Page, projectId?: string) => {
  const sidebar = page.locator(
    projectId ? `[data-sidebar-project-id="${projectId}"]` : '.sidebar-project',
  )
  const current = sidebar.filter({ has: page.locator('[aria-current="page"]') }).first()
  const row = (await current.count()) ? current : sidebar.first()
  const trigger = row.locator('.sidebar-project-open')
  if (await trigger.isVisible()) await trigger.click()
  else {
    await page.locator('.sidebar-projects-link').click()
    const card = projectId
      ? page.locator(`[data-project-id="${projectId}"] .project-card-main`)
      : page.locator('.project-card-main').first()
    await card.click()
  }
  return page.getByRole('region', { name: /^(新建对话|New chat)$/, exact: true })
}

export const openTaskComposer = (page: Page) => openProjectComposer(page)

/** 首行作为任务名称（内核取首行生成标题），正文带上目标与验收要求。 */
export const conversationText = (title: string, goal: string, criteria?: string) =>
  [title, goal, criteria ? `验收：${criteria}` : ''].filter(Boolean).join('\n')
