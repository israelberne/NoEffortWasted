/** 6类分类枚举，基于 Claude Code 官方架构 */
export enum Category {
  Core = 'Core',
  Skills = 'Skills',
  Hooks = 'Hooks',
  Memory = 'Memory',
  Tools = 'Tools',
  Prompts = 'Prompts',
}

/** 分类中文标签 */
export const CategoryLabel: Record<Category, string> = {
  [Category.Core]: '核心交互',
  [Category.Skills]: '技能调用',
  [Category.Hooks]: '钩子事件',
  [Category.Memory]: '记忆管理',
  [Category.Tools]: '工具使用',
  [Category.Prompts]: '提示词工程',
};

/** 分类描述 */
export const CategoryDesc: Record<Category, string> = {
  [Category.Core]: '用户指令、AI回复、对话流程 — 对应 Agentic Loop',
  [Category.Skills]: 'Skill 工具调用、skill 安装/配置',
  [Category.Hooks]: 'PreToolUse/PostToolUse/Stop 等钩子触发',
  [Category.Memory]: '记忆读写、CLAUDE.md 更新',
  [Category.Tools]: 'Bash/Read/Write/Edit/Glob/Grep 等内置工具调用',
  [Category.Prompts]: '系统提示词、CLAUDE.md 指令、skill 触发词',
};

export const ALL_CATEGORIES = Object.values(Category);
