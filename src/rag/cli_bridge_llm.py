import os
import shutil
import subprocess


class CLIBridgeLLM:
    """
    Optional local-machine bridge that reuses an already authenticated
    Claude Code CLI (`claude`), Codex CLI (`codex`), or Ollama CLI (`ollama`)
    when ALLOW_LOCAL_CLI_LLM=true is set on a personal workstation.
    """

    def __init__(self, provider: str | None = None):
        self.provider = provider or self._detect_provider()

    @staticmethod
    def _detect_provider() -> str | None:
        if os.getenv("ALLOW_LOCAL_CLI_LLM", "").lower() != "true":
            return None
        for cmd in ("claude", "codex", "ollama"):
            if shutil.which(cmd):
                return cmd
        return None

    def is_available(self) -> bool:
        return self.provider is not None

    def generate(self, prompt: str) -> str:
        if not self.provider:
            raise RuntimeError("No local CLI LLM bridge enabled or installed.")

        if self.provider == "claude":
            proc = subprocess.run(
                ["claude", "-p", prompt],
                capture_output=True,
                text=True,
                timeout=60,
                check=True,
            )
            return proc.stdout.strip()

        if self.provider == "codex":
            proc = subprocess.run(
                ["codex", "exec", prompt],
                capture_output=True,
                text=True,
                timeout=60,
                check=True,
            )
            return proc.stdout.strip()

        if self.provider == "ollama":
            model = os.getenv("OLLAMA_MODEL", "qwen2.5")
            proc = subprocess.run(
                ["ollama", "run", model, prompt],
                capture_output=True,
                text=True,
                timeout=60,
                check=True,
            )
            return proc.stdout.strip()

        raise RuntimeError(f"Unsupported CLI provider: {self.provider}")
