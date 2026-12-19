/** 在触发 Git 网络访问之前校验来源与完整提交，禁止浮动分支或带凭据的 URL。 */
export const validateKernelPin = (pin) => {
  if (pin?.repository !== 'https://github.com/CerrorJ/Agent-Team.git')
    throw new Error('内核仓库地址无效')
  if (typeof pin.sourceCommit !== 'string' || !/^[a-f0-9]{40}$/.test(pin.sourceCommit))
    throw new Error('内核锁定提交无效')
  if (typeof pin.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(pin.sha256))
    throw new Error('内核产物摘要无效')
}
