# 能源管理平台 — 最 MVP 版本产品与技术规划文档

> **定位**：单集团多工厂 · 内网本地部署 · 最小可闭环上线版本（V1.0-MVP）  
> **目标**：用最少页面（**已有 5 个组织权限页 + 新增 5 个核心业务页 + 升级 1 个概览页**）跑通「建档 → 抄表/补录 → 算能耗与电费 → 需量/离线告警」最小业务闭环，4 周内可交付首个工厂试运行。

---

## 一、 MVP 核心裁剪原则与最小闭环

### 1.1 最小价值闭环

```mermaid
flowchart LR
    S1["1. 组织与权限 (已完成)"] --> S2["2. 表计建档与电价配置"]
    S2 --> S3["3. 能耗统计与分时电费核算"]
    S3 --> S4["4. 离线/需量/越限告警闭环"]
```

- **保留（最 MVP 必做）**：能替代 Excel 人工抄表、能把每月国网电费拆到尖峰平谷与车间、能提前 15 分钟预警超需量罚款、能第一时间发现表计断线。
- **坚决砍掉（放入 V1.1 / 二期）**：
  - ❌ 虚拟计算表公式引擎（`A+B-C` 留待 V1.1，MVP 先按实体表级联汇总）
  - ❌ 三级能源平衡桑基图 / 线损分析（V1.1）
  - ❌ 产量录入与单耗 EnPI 考核 / 定额预算审批流（V1.1）
  - ❌ 强检周期工单、重点工艺设备（空压机/窑炉）专题分析、碳核查（V1.1 / 二期）
  - ❌ 远程反向控制、AI 负荷预测、多租户与公网短信（不做 / 二期）

---

## 二、 完整导航菜单与权限码规划

延续项目现有的 `MainLayout` 左侧导航与 RBAC `v-permission` 体系，MVP 阶段菜单收口为 **3 个一级入口**：

| 一级目录 | 二级菜单 | 路由路径 | 页面访问权限码 | 按钮权限码 | 状态 |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **平台概览** | 平台概览 | `/dashboard` | `dashboard:view` | — | **待升级** |
| **能源管理**（新增目录 `energy`） | 计量表计 | `/energy/meters` | `energy:meter:list` | `add` / `edit` / `delete` / `reading` | **MVP 新增** |
| | 电价与折标 | `/energy/pricing` | `energy:pricing:list` | `add` / `edit` / `delete` | **MVP 新增** |
| | 能耗统计 | `/energy/consumption` | `energy:consumption:list` | `export` | **MVP 新增** |
| | 电费与需量 | `/energy/tariff` | `energy:tariff:list` | `export` | **MVP 新增** |
| | 告警中心 | `/energy/alarms` | `energy:alarm:list` | `handle` / `rule` | **MVP 新增** |
| **组织与权限**（`sys`） | 企业管理 / 部门管理 / 用户管理 / 权限管理 / 角色管理 | `/system/*` | `sys:*:list` | `add` / `edit` / `delete` / `assign` / `resetPwd` | **已完成** |

---

## 三、 逐页 PRD 与 UI 规格（严格遵循极简 B 端规范）

> 全站所有新增页面统一复用 `<DataTable/>`、`<FilterBar/>`、`<Drawer/>`、`<StatusBadge/>`；去副标题、去表头竖线、紧凑 `48px` 行高、数字列右对齐 + `tabular-nums`、时间统一 `YYYY-MM-DD HH:mm`、高危操作收进 `...` 更多菜单并带二次确认、抽屉统一 `label-position="top"` 垂直表单 + `60px` 吸底操作栏。

### 页面 1：平台概览（升级 `/dashboard`）
- **定位**：按当前登录用户的 4 级数据权限自动过滤，展示集团或指定工厂的核心经营态势。
- **顶部操作栏**：页面标题 `平台概览` + 工厂范围快捷切换（仅在用户权限覆盖多厂时展示）+ 月份选择器（默认当月）。
- **核心区域（3 段扁平布局）**：
  1. **4 张等宽 KPI 指标卡**（纯文字 + 放大 `tabular-nums` 数字 + 环比，无装饰图标）：
     - 本月综合能耗（`tce`）
     - 本月预估电费（`元` / `万元`）
     - 本月最高 15min 需量（`kW`，附申报阈值占比 `%`）
     - 表计在线率（`%`，附待处理告警条数）
  2. **中部 2 列图表（8:4 网格，ECharts 单色极简风）**：
     - 左：本月每日综合能耗 / 用电量趋势图（支持 `综合能耗 tce` / `用电量 kWh` / `用水 m³` / `天然气 m³` 切换）
     - 右：各工厂/车间能耗 Top 排行（横向条形图或精简榜单）
  3. **底部待处理告警列表**：展示最新 5 条未处理告警（类型、对象、触发值、时间 `YYYY-MM-DD HH:mm`、状态标签、快捷「处理」按钮，点击跳转告警中心）。

---

### 页面 2：计量表计管理（`/energy/meters`）
- **定位**：MVP 阶段将「表计台账 + 计量层级 + 换表/手工补录」合一，作为全平台数据采集与核算的唯一资产源头。
- **页面布局**：左 `264px` 集团与工厂组织树 + 右侧 `<DataTable/>`（带 `<FilterBar/>`）。
- **筛选条件**：关键字（表计名称/编号/通讯地址）、能源介质（电/水/气/蒸汽）、计量层级（一级总表 / 二级车间 / 三级设备）、通讯状态（在线/离线/停用）。
- **表格列定义**：
  - `表计名称`（左对齐，纯文字，点击看详情抽屉）
  - `表计编号`（左对齐，等宽字体 `tnum`）
  - `能源介质`（左对齐，纯文字：电力 / 用水 / 天然气 / 蒸汽）
  - `计量层级`（左对齐，纯文字：一级总表 / 二级车间 / 三级设备）
  - `归属部门`（左对齐，纯文字：工厂 / 车间）
  - `最新示数`（**右对齐 + `tabular-nums`**，如 `128,450.6 kWh`）
  - `采集时间`（左对齐，`YYYY-MM-DD HH:mm`，`tnum`）
  - `状态`（左对齐，`<StatusBadge/>`：`在线 success` / `离线 danger` / `停用 default`）
  - `操作`（固定右侧，行内暴露 `详情`、`编辑`；`...` 更多菜单收口：`手工补录`、`换表登记`、`启停（二次确认）`、`删除（二次确认）`）
- **抽屉能力（均复用 `<Drawer/>` + 垂直表单）**：
  - **新增 / 编辑表计抽屉**：表计名称、编号、能源介质、计量层级、所属工厂、归属部门、互感器综合倍率（默认 `1`）、网关与通讯地址、采集方式（自动远传 / 人工抄表）、状态。
  - **手工补录抽屉**（解决无远传表或断点缺数）：选择抄表时间、录入示数（自动校验不小于上期底数并计算本次增量）、补录原因（必填留痕）。
  - **换表登记抽屉**（解决换表底数归零跳变）：录入旧表最终示数、新表起码、新表编号与换表时间，系统自动记录 `MeterReplaceLog` 实现读数无缝接续。

---

### 页面 3：电价与折标配置（`/energy/pricing`）
- **定位**：一页双 Tab，收口所有费用与折标煤计算口径，杜绝硬编码。
- **Tab 1：分时电价方案**
  - 按「工厂」维护（不同省份工厂电价不同），`<FilterBar>` 支持按工厂与状态筛选。
  - 表格列：`方案名称`、`适用工厂`、`生效月份`、`尖/峰/平/谷单价 (元/kWh)`（右对齐 `tnum`）、`申报需量阈值 (kW)`（右对齐 `tnum`）、`更新时间`、`状态`、`操作`（`编辑` + `...` 含 `启停` 与 `删除` 二次确认）。
  - 新增/编辑抽屉：适用工厂、方案名称、尖/峰/平/谷 4 档单价、24 小时时段归属配置（简洁的时段区间选择器）、基本电费计费方式（按需量 / 按容量）、申报最大需量阈值（kW）、需量单价（元/kW·月）。
- **Tab 2：折标煤系数**
  - 预置国家标准 GB/T 2589 系数（电力 `0.1229 kgce/kWh`、自来水 `0.0857 kgce/m³`、天然气 `1.2143 kgce/m³`、蒸汽 `0.1286 kgce/kg`），支持列表查看与点击 `编辑` 微调（记录最后修改时间 `YYYY-MM-DD HH:mm`）。

---

### 页面 4：能耗统计分析（`/energy/consumption`）
- **定位**：高频查数、对标与财务/管理导出核心页，替代每月人工汇总 Excel。
- **页面布局**：无顶部 KPI 卡；顶部 `<FilterBar>`（工厂/部门树选、能源介质[综合折标/电力/用水/天然气/蒸汽]、时间粒度[按日/按月]、日期范围）+ 右侧主操作按钮 `导出数据`（导出标准 CSV/Excel）。
- **主体内容**：
  1. **趋势对比图卡片**：展示当前筛选范围内各期能耗柱状/折线图（本期 vs 上期环比，干净纯白细边框 Tooltip + `tabular-nums`）。
  2. **明细 `<DataTable/>`**（按所选工厂/部门/表计汇总）：
     - `统计对象`（工厂 / 车间 / 表计名）
     - `能源介质`（纯文字）
     - `本期用量`（右对齐 `tnum` + 单位）
     - `上期用量`（右对齐 `tnum` + 单位）
     - `环比变化`（右对齐 `tnum`，如 `+4.2%` / `-3.1%`）
     - `折标煤 (tce)`（右对齐 `tnum`）
     - `预估费用 (元)`（右对齐 `tnum`）

---

### 页面 5：电费与需量监测（`/energy/tariff`）
- **定位**：直接为工厂省钱、防罚款的最高 ROI 页面。
- **筛选栏**：选择工厂（单选）、统计月份（`YYYY-MM`）+ `导出电费明细`。
- **主体内容**：
  1. **精简电费构成条（扁平分栏，无嵌套套娃卡）**：展示当月总电量（`kWh`）、电度电费（`元`）、基本电费（`元`）、预估总电费（`元`）、度电均价（`元/kWh`）、本月最高需量 / 申报红线（`kW`）。
  2. **双栏图表**：
     - 左：**分时电量与电费拆分**（尖/峰/平/谷柱状或环图 + 占比）
     - 右：**15 分钟最大需量趋势图**（逐日最高需量折线 + 红色虚线标注「申报需量红线」与黄色虚线标注「90% 预警线」）
  3. **分时电费核对 `<DataTable/>`**：按日期或按车间展示 `尖段`、`峰段`、`平段`、`谷段` 电量（`kWh`）、`合计电量`、`电度电费 (元)`、`度电均价 (元/kWh)`（全部数值列右对齐 + `tabular-nums`）。

---

### 页面 6：告警中心（`/energy/alarms`）
- **定位**：一页双 Tab，跑通「触发 → 确认 → 处理留痕」最简闭环。
- **Tab 1：告警记录**
  - `<FilterBar>`：工厂筛选、告警类型（`通讯离线` / `需量预警` / `能耗越限`）、告警级别（`严重` / `一般`）、处理状态（`待处理` / `已处理` / `已忽略`）、关键词。
  - `<DataTable>` 列：`告警时间 (YYYY-MM-DD HH:mm)`、`所属工厂`、`告警对象（表计/节点）`、`告警类型`、`告警内容`、`触发值 / 阈值`（右对齐 `tnum`）、`状态`（`<StatusBadge/>`：`待处理 warning/danger`、`已处理 success`、`已忽略 default`）、`操作`（`处理` / `详情`）。
  - **告警处置抽屉**：展示告警快照，填写处理结果（`已解决` / `误报忽略`）与处理说明，提交后记录处理人与处理时间（`YYYY-MM-DD HH:mm`）。
- **Tab 2：告警规则**
  - 极简规则表格 + 新增/编辑抽屉，支持配置三类规则：
    1. **通讯离线告警**：表计连续 `N` 分钟无数据上报（默认 `30` 分钟）
    2. **需量预警**：工厂 15 分钟滑窗需量达到申报阈值的 `X%`（默认 `90%`）
    3. **日能耗越限**：指定表计/车间单日用量超过设定阈值

---

## 四、 MVP 最小数据模型（直接对应 `src/types/energy.ts`）

MVP 仅需 **6 张核心业务表 / 类型接口**，极度克制，便于前后端快速同步落地：

```mermaid
erDiagram
    METER_DEVICE ||--o{ METER_REPLACE_LOG : "换表记录"
    METER_DEVICE ||--o{ METER_READING_LOG : "抄表与补录流水"
    METER_DEVICE ||--o{ ENERGY_DAILY_STAT : "日能耗与分时电费聚合"
    TARIFF_PLAN ||--o{ ENERGY_DAILY_STAT : "计费依据"
    ALARM_RULE ||--o{ ALARM_RECORD : "触发告警"
    METER_DEVICE ||--o{ ALARM_RECORD : "告警对象"
```

| 核心模型 | 关键字段（MVP 精简版） | 说明 |
| :--- | :--- | :--- |
| **`MeterDevice`**（计量表计） | `id`, `code`, `name`, `energyType`, `level (1\|2\|3)`, `enterpriseId`, `deptId`, `ratio`（倍率）, `collectMode ('auto'\|'manual')`, `gatewayCode`, `commAddress`, `latestReading`, `latestReadAt`, `onlineStatus ('online'\|'offline'\|'disabled')`, `status`, `createdAt` | 一期直接承载计量层级与组织归属，不额外引入复杂虚拟树 |
| **`MeterReplaceLog`**（换表记录） | `id`, `meterId`, `oldMeterCode`, `oldFinalReading`, `newMeterCode`, `newInitialReading`, `replacedAt`, `operator`, `remark` | 解决换表底数归零导致算错能耗的必杀字段 |
| **`TariffPlan`**（分时电价） | `id`, `enterpriseId`, `name`, `sharpPrice`, `peakPrice`, `flatPrice`, `valleyPrice`, `demandThresholdKw`, `demandUnitPrice`, `effectiveMonths`, `status`, `updatedAt` | 按工厂配置，支撑分时电费与需量红线 |
| **`CoalFactor`**（折标系数） | `id`, `energyType`, `unit`, `factorKgce`, `updatedAt` | 统一折算为 `tce` |
| **`EnergyDailyStat`**（日能耗聚合） | `id`, `statDate`, `enterpriseId`, `deptId`, `meterId`, `energyType`, `usage`, `sharpUsage`, `peakUsage`, `flatUsage`, `valleyUsage`, `maxDemandKw`, `costYuan`, `tce` | 支撑概览、能耗统计、电费与需量三大页面直接查询 |
| **`AlarmRule` & `AlarmRecord`** | 规则：`id`, `name`, `enterpriseId`, `meterId?`, `alarmType`, `severity`, `thresholdValue`, `status`<br/>记录：`id`, `ruleId`, `enterpriseId`, `meterId`, `meterName`, `alarmType`, `severity`, `message`, `triggerValue`, `thresholdText`, `handleStatus`, `triggeredAt`, `handledAt?`, `handler?`, `handleRemark?` | 覆盖离线 / 需量 / 越限三类最刚需告警闭环 |

---

## 五、 4 级数据权限在 MVP 业务层的统一透传规则

延续已实现的 `resolveUserDataScope(user, role)` 解耦模型，所有能源业务接口（前端 Mock API 与后端 Service）统一执行以下过滤逻辑：

| 生效数据权限 (`DataScope`) | 计量表计 / 告警 / 能耗 / 电费查询过滤规则 |
| :--- | :--- |
| **`ALL`（全部）** | 不限制，查看集团下全部工厂与车间数据 |
| **`FACTORY_AND_CHILD`（本工厂及下级）** | 过滤 `enterpriseId ∈ collectSubtree(user.enterpriseId)` |
| **`CUSTOM_FACTORY`（指定工厂）** | 过滤 `enterpriseId ∈ effectiveScope.factoryIds`（**完全脱离用户自身行政归属部门**） |
| **`DEPT`（仅本部门）** | 过滤 `enterpriseId === user.enterpriseId && deptId === user.deptId`（电费总览仅展示归属工厂脱敏/本车间分摊数据） |

---

## 六、 最简内网本地部署架构（单机开箱即用）

为降低一期交付门槛，后端与存储采用 **“极简双进程 + 单库双用”** 架构：

```mermaid
flowchart LR
    G["工厂边缘网关 (Modbus/DL645 -> MQTT)"] --> E["EMQX (内网 Docker)"]
    E --> S["EMS 核心服务 (采集入库 + 核算告警 + REST API)"]
    S --> DB[("PostgreSQL 16 + TimescaleDB (关系与时序合一)")]
    S --> R[("Redis 7 (快照与需量滑窗)")]
    U["内网浏览器"] --> N["Nginx (托管 Vue 3 前端 + 反向代理)"]
    N --> S
```

- **为什么 MVP 选 `PostgreSQL + TimescaleDB` 而不上独立时序库？**
  - 一期 3~10 座工厂、≤ 3,000 块表计的规模下，单台 `16C 32G` 内网服务器即可轻松扛住，**少维护一套异构数据库**，备份还原只需一条 `pg_dump` 脚本，且原生支持 SQL 联表（表计档案直接 `JOIN` 时序聚合视图）。
- **交付形态**：提供 1 套 `docker-compose.yml` + 离线镜像包，内网机房 30 分钟内拉起全栈服务。

---

## 七、 4 周 MVP 交付排期与验收标准（DoD）

| 周期 | 核心工作 | 交付验收标准（DoD） |
| :--- | :--- | :--- |
| **Week 1** | 能源模型与配置域上线（`energy.ts` 类型/Mock/API、计量表计管理、电价与折标配置、权限菜单联调） | 可完整维护多工厂表计、执行手工补录与换表、配置分时电价与折标系数 |
| **Week 2** | 核心监测与核算域上线（能耗统计分析 + 导出、电费与需量监测、平台概览升级） | 支持按日/月查多介质能耗及环比、输出尖峰平谷电费拆分与 15min 需量红线图 |
| **Week 3** | 告警中心与 4 级数据权限联调（告警记录处置闭环 + 3 类告警规则 + 全页数据权限穿透验证） | 用 4 类测试账号（admin / director / auditor / zhangming）分别登录，验证越权数据完全不可见 |
| **Week 4** | 试点工厂真实数据接入联调、边界异常测试（换表/离线/导出）、内网 Docker 打包验收 | `vue-tsc --noEmit && vite build` 零报错；试点工厂模拟电费与国网账单误差 ≤ ±1.5% |

---

> [!IMPORTANT]
> **待确认后即可立即进入 Week 1 代码落地**：当前工作区已创建好空文件 `src/types/energy.ts`、`src/mock/energySeed.ts`、`src/api/energy.ts`，一旦您确认上述 MVP 规划范围，我将立即按此文档先完成 **能源数据层 + 「计量表计」与「电价与折标」** 两个基础配置模块的代码生成。
