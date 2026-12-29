import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { command, prepareControlledFixture, waitForState } from './delivery-fixture'

/** 一段待验收的改动，回复里带有网址和文件链接；执行端口受控，不代表真实 CLI。 */
export const prepareReviewableChange = () =>
  prepareControlledFixture(
    async (kernel, projectId, roleId) => {
      const taskId = await command(kernel, {
        type: 'task.create',
        projectId,
        roleId,
        title: '受控合并对话',
        goal: '写入一个文件',
        acceptanceCriteria: '可以合并',
      })
      await command(kernel, { type: 'run.start', taskId, expectedVersion: 1 })
      await waitForState(
        kernel,
        (state) => state.tasks.find((task) => task.id === taskId)?.status === 'in_review',
      )
      return { taskId }
    },
    async (input) => {
      await writeFile(join(input.cwd, 'hello.txt'), 'first\nsecond\n')
      input.onEvent?.({
        type: 'tool_start',
        toolUseId: 'one',
        toolName: 'Bash',
        label: '运行命令',
        detail: '检查结果',
        command: 'cat hello.txt --token abc.def-123',
      })
      return {
        answer: '根因见 [说明页](https://example.com/guide) 和 [源码](src/a.ts)。',
        sessionId: 'controlled-session',
      }
    },
  )
