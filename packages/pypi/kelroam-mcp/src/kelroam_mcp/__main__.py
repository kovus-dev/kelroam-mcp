"""Prints where to get the Kelroam MCP server to stderr and exits with code 1.

Reads no files and makes no network requests.
"""

import sys

MESSAGE = (
    "The Kelroam MCP server ships with the Kelroam desktop app; it is not in this package.\n"
    "Install Kelroam and connect your agent with the setup steps at https://kelroam.com/agents/\n"
)


def main() -> int:
    sys.stderr.write(MESSAGE)
    return 1


if __name__ == "__main__":
    sys.exit(main())
