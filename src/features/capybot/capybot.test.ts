import assert from "node:assert/strict";
import test from "node:test";
import { CAPYBOT_SYSTEM_PROMPT } from "./system-prompt.ts";
import { availableTools, isWriteTool } from "./tool-catalog.ts";

const names = (allowWrites: boolean) => availableTools(allowWrites).map((tool) => tool.function.name);

test("writes stay off until the user enables them", () => {
  assert.deepEqual(names(false), ["get_planner_context", "get_week_plan"]);
});

test("enabling writes adds exactly the two write tools", () => {
  assert.deepEqual(names(true), [
    "get_planner_context",
    "get_week_plan",
    "complete_session",
    "log_extra_task",
  ]);
});

test("the system prompt keeps the Vietnamese default and the tool boundary", () => {
  assert.match(CAPYBOT_SYSTEM_PROMPT, /tiếng Việt/);
  assert.match(CAPYBOT_SYSTEM_PROMPT, /Không tự tạo, thay thế hoặc âm thầm sửa Weekly Plan/);
  assert.match(CAPYBOT_SYSTEM_PROMPT, /get_planner_context/);
});

test("every tool with a write side effect is classified as one", () => {
  assert.equal(isWriteTool("complete_session"), true);
  assert.equal(isWriteTool("log_extra_task"), true);
  assert.equal(isWriteTool("get_planner_context"), false);
  assert.equal(isWriteTool("get_week_plan"), false);
});
