// Participants in this tiny conversation demo.
type Role = "user" | "assistant";

// Canonical chat message shape passed through the loop.
type Message = {
  role: Role;
  content: string;
};

// Event stream emitted by the agent loop.
// Think of this as a minimal tracing protocol for UI/logging layers.
type AgentEvent =
  // Whole loop begins.
  | { type: "agent_start" }
  // A message bubble starts rendering.
  | { type: "message_start"; role: Role }
  // Assistant token/character streaming update.
  | { type: "message_update"; role: "assistant"; delta: string }
  // A message bubble finishes rendering.
  | { type: "message_end"; role: Role }
  // Whole loop ends and returns final transcript.
  | { type: "agent_end"; messages: Message[] };

// Callback used by the core loop to publish lifecycle events.
type Emit = (event: AgentEvent) => void;

// Minimal stdout declaration so TypeScript can type-check process.stdout.write
// even if Node typings are not included in this demo environment.
declare const process: { stdout: { write(str: string): void } };

// Extremely small "model" implementation used only for Demo 1.
class TinyModel {
  async complete(messages: Message[], emit: Emit): Promise<Message> {
    // Demo 1 只模拟“模型生成文本”，不处理工具和持久化。
    // Collect all user turns as model input context.
    const userText = messages
      .filter((message) => message.role === "user")
      .map((message) => message.content)
      .join("\n");

    // Produce a deterministic assistant reply for teaching purposes.
    const answer = `Agent Loop 会反复执行：读取上下文 -> 请求模型 -> 处理结果 -> 更新上下文。用户刚才说：${userText}`;

    // Simulate streaming output one character at a time.
    emit({ type: "message_start", role: "assistant" });
    for (const word of answer.split("")) {
      emit({ type: "message_update", role: "assistant", delta: word });
      // Small delay so streaming is visible in terminal output.
      await sleep(4);
    }
    // Emit newline after streaming is done to separate from next event logs.
    emit({ type: "message_update", role: "assistant", delta: "\n" });
    emit({ type: "message_end", role: "assistant" });

    // Return the final assistant message back to the loop state.
    return { role: "assistant", content: answer };
  }
}

// Minimal single-turn agent loop:
// 1) initialize context
// 2) notify lifecycle events
// 3) call model
// 4) append model output to context
// 5) return final transcript
async function runAgentLoop(input: string): Promise<Message[]> {
  // Event history is kept to show that loops usually track execution traces.
  const events: AgentEvent[] = [];
  const emit: Emit = (event) => {
    // Store event first, then render it.
    events.push(event);
    printEvent(event);
  };

  // Loop state starts with one user message.
  const messages: Message[] = [{ role: "user", content: input }];
  const model = new TinyModel();

  // Emit lifecycle markers so observers can render progress.
  emit({ type: "agent_start" });
  emit({ type: "message_start", role: "user" });
  emit({ type: "message_end", role: "user" });

  // 真实 Agent Loop 的第一步也是：把当前上下文交给模型。
  const assistant = await model.complete(messages, emit);
  messages.push(assistant);

  // Publish terminal event with the final state snapshot.
  emit({ type: "agent_end", messages });
  return messages;
}

// Terminal renderer for the demo event protocol.
function printEvent(event: AgentEvent): void {
  switch (event.type) {
    case "message_start":
    case "message_end":
      // For user/assistant boundaries, print structured lifecycle lines.
      console.log(`event: ${event.type} ${event.role}`);
      break;
    case "message_update":
      // Stream raw text chunks without adding newlines.
      process.stdout.write(event.delta);
      break;
    case "agent_end":
      // Print a newline before summary because stream output is inline.
      console.log(`\nevent: agent_end (${event.messages.length} messages)`);
      break;
    default:
      // Exhaustive fallback for currently unhandled event types.
      console.log(`event: ${event.type}`);
  }
}

// Tiny async sleep helper used to simulate token latency.
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Execute the demo once with a prompt.
await runAgentLoop("请用一句话解释 Agent Loop。");

// Makes this file an explicit module so top-level await is allowed.
export {};
