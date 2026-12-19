# v1.0.4 浏览器验收 / Browser acceptance

2026-12-19 UTC · Issue #1 · OpenWrt 25.12.6 x86_64 · Linux 6.12.112 · Xray 26.10.21

使用隔离的 QEMU 虚拟机、真实 LuCI、无头 Microsoft Edge 和 Playwright。测试节点是隔离网段内提供受控响应的 Shadowsocks 节点。浏览器通过面板实际新增和测试节点、设置默认、确认启用和停用，使用已安装包的 RPC 与服务。没有向页面注入业务数据、修改按钮状态或替换 RPC。浏览器只允许访问本机转发的测试站点。

## 结果

| 场景 | 实测结果 |
| --- | --- |
| 旧版复现 | 在 0.2.1-r1 和 1.0.3-r1 上，节点测试成功后设为默认，校验返回规则变更且无需重启，页面却以影响不一致为由拒绝继续。在另一个已保存默认节点的 1.0.3-r1 实例上，启用按钮带有 `disabled="false"`，浏览器仍将按钮禁用。 |
| 停用实例升级 | 分别从 0.2.1-r1、1.0.3-r1 升级到 1.0.4-r1。升级前保留已测试但还没有设为默认的节点。节点库、分流配置、启用设置的 SHA256 均保持一致。重新登录 LuCI 后，两个实例都能从原来的失败步骤继续完成保存、启用和停用。 |
| 全新安装 | 没有节点时保持停用，启用按钮不可用。通过面板新增节点、确认试用、测试并标记验证，等候超过 10 秒再点击“设为默认”。自动复测通过，检查改动后进入保存确认。 |
| 仅保存 | `change_kind=rules`、`impact.enabled=false`、`impact.restart_required=false`。确认保存并刷新后，默认节点保留，启用按钮没有 disabled 属性。启用值仍为 0，未创建 LaneKeep 表，DHCP 配置与安装前一致。 |
| 启用 | 取消确认后继续停用。再次操作并确认后显示可用的停用按钮。状态回读显示核心运行、门控 OPEN，规则和设备成员均匹配。 |
| 运行中检查 | 更改未分组设备去向并检查改动，页面提示需要重启核心，返回的 enabled 与 restart_required 都为 true。取消后未应用这项改动。旧版升级保留常规模式时，使用切换到直连的草稿进行检查。 |
| 两个标签页 | 停用时在设备页检查规则改动，在另一个标签页确认启用，然后回到设备页确认之前的草稿。页面提示启用状态发生变化，需要重新检查。配置摘要、核心进程号和未分组设备去向保持不变。 |
| 停用 | 取消停用后仍在运行。确认停用后按钮恢复可用，默认节点保留。DHCP、网络和防火墙配置恢复，LaneKeep 的 nft 表和 30210 策略规则消失。比较 nft 规则集时排除了会变化的流量计数。 |

手动测试和设为默认时的自动测试复用同一节点测试。前期快速点击曾触发既有的 10 秒间隔限制，取消后等待再试即可。最终完整流程留出了该间隔，两次测试均成功，未跳过失败提示。页面资源使用 `v1_0_4_r1` 路径。验收期间浏览器启用了请求拦截，未验证所有日常缓存场景。

## 构建和检查

- `luci-app-lanekeep-1.0.4-r1.apk`，309735 字节，SHA256 `4e1b3fd139237e6b5f519113f512fab8586084a293295d0a51ce17584c13cb94`。
- 解包后的 106 个有效载荷文件与构建目录逐一比对一致，另有 3 个 apk 包管理元数据文件。测试环境保留用户配置，校验安装文件时单独核对这些配置。
- `python -B -m unittest discover -s tests -v` 通过 11 项。用 `node --test tests/activation.cjs` 运行 3 组回归测试，覆盖按钮状态、停用保存、运行中重启以及缺失或自相矛盾的影响说明。
- 本轮验证停用实例的升级和启停流程，未覆盖报告者的 ARM 设备、macOS Chrome、已启用实例的在线升级或所有节点协议。此次没有改动分流、DNS 和防火墙规则。此前防泄漏测试的范围见 [v1.0.3 记录](../v1.0.3/acceptance.md)。

## English summary

Both 0.2.1-r1 and 1.0.3-r1 rejected a valid default-node change while disabled. Edge also treated the old false-valued disabled attribute as present. The final APK passed a clean install and separate upgrades from both disabled versions using actual LuCI pages and a controlled node. Saving kept interception off. Activation required a separate confirmation and reached OPEN. A live rule edit still required restart confirmation. A stale save from another tab was rejected. Disabling restored the configuration and removed the LaneKeep table and policy rule. These results cover the isolated x86_64 fixture and headless Edge. The reporter's ARM hardware and macOS Chrome remain untested.
