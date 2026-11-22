export interface ToolDefinition {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

export const READ_TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "get_planner_context",
      description:
        "Đọc trạng thái CapyPlanner hiện tại: hôm nay, tuần hiện tại, Weekly Plan, Daily Plan cho ngày mai và thống kê. Gọi trước khi trả lời câu hỏi về kế hoạch hay số liệu.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "get_week_plan",
      description: "Đọc một Weekly Plan theo ngày bắt đầu tuần (Thứ Hai, YYYY-MM-DD).",
      parameters: {
        type: "object",
        properties: { weekStart: { type: "string", description: "Thứ Hai dạng YYYY-MM-DD" } },
        required: ["weekStart"],
      },
    },
  },
];

export const WRITE_TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "complete_session",
      description:
        "Đánh dấu hoàn thành một Session đã có. Chỉ gọi khi người dùng đã nói rõ muốn đánh dấu hoàn thành.",
      parameters: {
        type: "object",
        properties: { sessionId: { type: "integer", description: "Id Session trong dữ liệu đã đọc" } },
        required: ["sessionId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "log_extra_task",
      description:
        "Ghi một task đã hoàn thành ngoài kế hoạch (một lần, không thuộc GOAL hay Weekly Plan). Chỉ gọi khi người dùng đã nói rõ.",
      parameters: {
        type: "object",
        properties: { title: { type: "string", description: "Tên task đã làm" } },
        required: ["title"],
      },
    },
  },
];

/** Write tools are offered only after the user turns the confirmation switch on. */
export function availableTools(allowWrites: boolean): ToolDefinition[] {
  return allowWrites ? [...READ_TOOLS, ...WRITE_TOOLS] : READ_TOOLS;
}

export function isWriteTool(name: string): boolean {
  return WRITE_TOOLS.some((tool) => tool.function.name === name);
}
