import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CAPYBOT_SYSTEM_PROMPT } from "./system-prompt.ts";
import { availableTools, isWriteTool } from "./tool-catalog.ts";

const names = (allowWrites: boolean) => availableTools(allowWrites).map((tool) => tool.function.name);

test("writes stay off until the user enables them", () => {
  assert.deepEqual(names(false), ["get_planner_context", "get_week_plan", "get_goal_tree"]);
});

test("enabling writes adds the GOAL editor alongside the plan tools", () => {
  assert.deepEqual(names(true), [
    "get_planner_context",
    "get_week_plan",
    "get_goal_tree",
    "complete_session",
    "log_extra_task",
    "add_plan_item",
    "move_plan_item",
    "remove_plan_item",
    "edit_goal_tree",
  ]);
});

test("the GOAL editor never offers deletion", () => {
  const toolNames = availableTools(true).map((tool) => tool.function.name);
  assert.equal(toolNames.some((name) => name.startsWith("delete_")), false);
  const editor = availableTools(true).find((tool) => tool.function.name === "edit_goal_tree")!;
  const params = editor.function.parameters as { required?: string[] };
  assert.deepEqual(params.required, ["action"]);
  assert.doesNotMatch(
    JSON.stringify(editor.function.parameters),
    /"delete_goal"|"delete_project"|"delete_session"/,
  );
});

test("the GOAL tool payload carries Project descriptions", () => {
  const source = readFileSync(new URL("./tools.ts", import.meta.url), "utf8");
  assert.match(
    source,
    /projectId: project\.id,\s*\n\s*title: project\.title,\s*\n\s*description: project\.description,/,
  );
});

test("the prompt names the GOAL tools and forbids deletion", () => {
  assert.match(CAPYBOT_SYSTEM_PROMPT, /get_goal_tree/);
  assert.match(CAPYBOT_SYSTEM_PROMPT, /edit_goal_tree/);
  assert.match(CAPYBOT_SYSTEM_PROMPT, /không xoá|Không xoá/i);
});

test("the system prompt keeps the Vietnamese default and the tool boundary", () => {
  assert.match(CAPYBOT_SYSTEM_PROMPT, /tiếng Việt/);
  assert.match(CAPYBOT_SYSTEM_PROMPT, /Không tự tạo hay thay thế Weekly Plan/);
  assert.match(CAPYBOT_SYSTEM_PROMPT, /get_planner_context/);
  assert.match(CAPYBOT_SYSTEM_PROMPT, /itemId/);
  assert.doesNotMatch(CAPYBOT_SYSTEM_PROMPT, /freeHours/);
});

test("the write switch names every authority it unlocks, and excludes deletion", () => {
  const panel = readFileSync(new URL("./components/CapyBotPanel.tsx", import.meta.url), "utf8");
  const label = panel.match(/\n\s*(Cho phép CapyBot[^\n]*)\n/)?.[1] ?? "";
  assert.ok(label, "the write-switch label was not found");
  assert.match(label, /Goal/);
  assert.match(label, /không xoá/);
});

test("every tool with a write side effect is classified as one", () => {
  for (const name of [
    "complete_session",
    "log_extra_task",
    "add_plan_item",
    "move_plan_item",
    "remove_plan_item",
    "edit_goal_tree",
  ]) {
    assert.equal(isWriteTool(name), true, `${name} must be a write tool`);
  }
  assert.equal(isWriteTool("get_planner_context"), false);
  assert.equal(isWriteTool("get_week_plan"), false);
  assert.equal(isWriteTool("get_goal_tree"), false);
});
