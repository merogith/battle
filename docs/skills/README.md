# North Road studio skills

These are original, repository-specific instructions. They contain no executable hooks. Each skill works as a standalone checklist or an agent skill.

| When | Skill | Example request |
| --- | --- | --- |
| Designing an episode or a battle | [north-road-design](north-road-design/SKILL.md) | “Use $north-road-design to make the next town teach switching through a local mystery. Show how each crossing can win.” |
| Evaluating a build | [north-road-playtest](north-road-playtest/SKILL.md) | “Use $north-road-playtest to check if a first-time phone player can recover from a Gym loss. Separate observations from scripted checks.” |

To use one directly, point your coding agent at its `SKILL.md` and open the Battle checkout as the working directory. For automatic discovery in Codex, copy the desired skill directory, including its `SKILL.md`, into your personal `~/.agents/skills/` directory and start a fresh session. Keep the folder name unchanged. Review the copy when the game changes.

For a blind test, only the observer reads these files. The player gets a fresh profile, a URL and one neutral goal.
