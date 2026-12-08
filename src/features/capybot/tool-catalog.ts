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
  {
    type: "function",
    function: {
      name: "get_goal_tree",
      description:
        "Đọc toàn bộ cây GOAL: Goal → Project → Session/Subtask, kèm goalId, projectId, sessionId. Mỗi Project có `sessions` (đang mở và vừa xong trong tuần này) và `completedSessions` (đã xong ở tuần trước, ẩn khỏi bảng GOAL). Gọi trước khi trả lời câu hỏi về GOAL và luôn gọi trước khi sửa, để lấy đúng id.",
      parameters: { type: "object", properties: {}, required: [] },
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
  {
    type: "function",
    function: {
      name: "add_plan_item",
      description:
        "Thêm một Session vào Weekly Plan đang mở và gán cho một ngày. Gọi sau khi người dùng xác nhận đề xuất; nếu chưa rõ, hỏi lại trước.",
      parameters: {
        type: "object",
        properties: {
          weekStart: { type: "string", description: "Thứ Hai dạng YYYY-MM-DD" },
          sessionId: { type: "integer", description: "Id Session trong dữ liệu đã đọc" },
          plannedDate: { type: "string", description: "Ngày phân bổ dạng YYYY-MM-DD trong tuần đó" },
        },
        required: ["weekStart", "sessionId", "plannedDate"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "move_plan_item",
      description:
        "Dời một Session đã thuộc Weekly Plan sang ngày khác trong cùng tuần. Gọi sau khi người dùng xác nhận; ngày cũ được giữ làm lịch sử.",
      parameters: {
        type: "object",
        properties: {
          itemId: { type: "integer", description: "weeklyPlanItem itemId trong dữ liệu đã đọc" },
          toDate: { type: "string", description: "Ngày mới dạng YYYY-MM-DD" },
        },
        required: ["itemId", "toDate"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "remove_plan_item",
      description:
        "Bỏ một Session khỏi Weekly Plan đang mở. Gọi sau khi người dùng xác nhận rõ; thao tác này loại Session khỏi mẫu số tuần đó.",
      parameters: {
        type: "object",
        properties: { itemId: { type: "integer", description: "weeklyPlanItem itemId trong dữ liệu đã đọc" } },
        required: ["itemId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "edit_goal_tree",
      description:
        "Tạo hoặc sửa Goal, Project, Session, Subtask trong GOAL. Chỉ có sáu action: create_goal, update_goal, create_project, update_project, create_session, update_session — không có xoá. Chỉ gọi sau khi người dùng đã xác nhận rõ trong cuộc trò chuyện; với update chỉ gửi các trường cần đổi, trường không gửi sẽ giữ nguyên, gửi chuỗi rỗng để xoá.",
      parameters: {
        type: "object",
        properties: {
          action: {
            type: "string",
            enum: [
              "create_goal",
              "update_goal",
              "create_project",
              "update_project",
              "create_session",
              "update_session",
            ],
            description: "Thao tác cần làm",
          },
          goalId: { type: "integer", description: "goalId trong get_goal_tree" },
          projectId: { type: "integer", description: "projectId trong get_goal_tree" },
          sessionId: { type: "integer", description: "sessionId trong get_goal_tree" },
          parentSessionId: {
            type: "integer",
            description: "Chỉ khi tạo Subtask: sessionId của Session cha",
          },
          title: { type: "string", description: "Tên Goal, Project hoặc Session" },
          description: { type: "string", description: "Mô tả Goal hoặc Project" },
          difficulty: {
            type: "string",
            enum: ["easy", "medium", "hard"],
            description: "Mức độ khó của Session; mặc định easy, chỉ đổi khi người dùng nói rõ",
          },
          dueDate: { type: "string", description: "Ngày đến hạn dạng YYYY-MM-DD, hoặc chuỗi rỗng để xoá" },
          url: { type: "string", description: "Link http:// hoặc https://, hoặc chuỗi rỗng để xoá" },
        },
        required: ["action"],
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
