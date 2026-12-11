# Changelog

Notable user-facing changes to Cutting Board. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

Versions follow `0.MINOR.PATCH`: MINOR for features or control CLI contract changes, PATCH for fixes only.

## 0.8.0 - 2026-12-11

### Added

- `control create-profile` saves a new launch profile with its first task, and `control add-task` adds a task to a profile, even while its other tasks run. Both save through the same locked, validated path as the app's own forms, refuse a profile or task name already in use (`profile_exists`, `task_exists`), and never set prepare settings.
- `control remove-task` removes a task from a profile without stopping anything. A container task can be removed while its container runs, which then stays in the Docker tab; a running process task is refused with `task_active`, and a profile's last task with `last_task`.
- `control delete-profile` deletes a launch profile with all its tasks without stopping anything. It is refused with `task_active` while any process task runs, so stop the profile first; containers may keep running and stay in the Docker tab.
- `control start` and `control stop` without `--task` act on a whole profile, one task at a time, each through its own operation. Start goes in saved order, skips tasks already active, does not wait for readiness and stops at the first failure; stop goes in reverse order, attempts every task and leaves running a process started outside the app that a task of another profile also matches. The result lists each task's outcome.
- `control update --name` renames a stopped task. Its earlier logs and last operation stay under the old name.
- `control services` lists the processes and Docker containers the app detects, with their ports, state and the saved task they match, without commands, arguments, working directories or environment values.
- Docker port chips link to the browser when a probe confirms the port answers as a web server, over HTTP or HTTPS, instead of relying on a fixed list of ports.

### Changed

- The board plans its layout from the card counts of its groups, choosing card density, column count and group spans to avoid orphan cards, unbalanced rows and holes. Starting or stopping a container or resizing the console no longer reflows the board.
- Docker groups with a running container come first, and groups with nothing running are set apart like idle launch profiles.
- Stopped Docker containers are muted like stopped launch tasks, while their controls keep full strength.

### Fixed

- Claude Code sessions no longer appear among discovered services.
- Spring tasks launched through Maven keep the `system`-scope jars their module's pom.xml declares on the classpath, which the runtime classpath left out.
- A task stopped on purpose no longer turns `failed` straight after the stop, which happened when its process exited during the stop and was read back later as killed by the signal.

## 0.7.0 - 2026-11-03

First versioned release. It covers the changes since 0.6.0; earlier versions are not recorded.

### Added

- `cutting-board control`: a local CLI that lists, starts, stops and restarts saved launch tasks and reads their logs, printing JSON and talking to the running app over a private per-user socket.
- `cutting-board help` prints the full control reference: commands, responses, exit codes and how `wait` decides. `control help` and `--help` after any control command print it too.
- `control wait`: waits until a task is ready, judged by Docker health, a port connection, or a `--log-pattern` match in the current run, and fails when the run has already failed. It reports `waiting_for: "prepare"` while a build runs and checks only the task it waits for. An app that quits during the wait is reported as `unavailable` (exit code `7`) about 5 seconds later, while a slow or busy app counts as a timeout and a quick app restart does not end the wait.
- `control show` returns a task's saved values. `control update` changes a stopped task's command, working directory, expected port or prepare setting. Both return `resolved`, the build and launch commands a start would really run, including when project detection chose them. Like `command`, it shows saved values unmasked.
- `control logs --current-run` returns only what the latest start wrote.
- `control logs --prepare` returns the output of a task's latest prepare step, with its state, times and failure reason, and a `prepare_failed` error points to it. It also explains a first start that failed to build and a failed restart of a process Cutting Board did not start.
- An operation's `prepare` field, shown by `control operation`, `status` and `list`, says whether a build is running, skipped, succeeded or failed.
- Launch profiles on the board: cards with start, stop and restart actions, confirmation prompts, task details, opening a task in the browser, and running a group's Docker containers from its profile.
- Project-aware lifecycle for Spring tasks, which builds before starting and shows active Spring profiles. A failed build during a restart leaves the old process running.
- Docker controls in the app, related containers shown on service cards, container logs, opening a container's web ports in the browser, and stopping a Compose group with `compose down`.
- Live consoles for services and launch tasks, including tasks started outside Cutting Board, in a resizable dock with search, keyboard navigation, text selection and manual spacing.
- Service and launch restart actions, and live CPU and memory usage.
- In-app updates that rebuild from the local source checkout, on macOS and Linux, with blocking progress and live build output.

### Changed

- New interface: a redesigned service board with neutral floating panels and window controls in the toolbar. Board columns stay steady as cards come and go.
- Board groups show card counts, and larger groups and active launch groups come first. Idle launch groups and stopped tasks are marked at a glance.
- Settings changes apply immediately. Launch groups and profile creation are simpler.
- The control CLI reports container failures with typed codes `container_missing`, `docker_unavailable` and `container_action_failed` rather than generic or misleading ones, and `status` includes the container reason.
- Process refreshes and rolling consoles do less background work.

### Fixed

- The profile edit form refuses to save over a change made after it opened, such as one from `control update`. The check runs at the moment of writing, so a change made while the save is under way is not overwritten either.
- Listing containers gives up after 10 seconds, so a hung Docker daemon no longer blocks container views or `control` status requests indefinitely. `control wait` on a task that is not a container does not depend on Docker at all.
- Stopping a profile while Docker is unavailable or hung reports that its containers may still be running, instead of claiming success. Its other tasks are still stopped.
- `control logs` reads the same output as the app for processes started outside Cutting Board, no longer returns part of a cut-off start marker, and drops the blank line each start left behind. A process with many open files no longer loses its log source.
- `control logs`, `start`, `stop` and `restart` say which of the profile and the task does not exist, and `logs` on an unknown profile returns `unknown_profile`.
- A task whose build could not be planned leaves the reason in its log.
- macOS privacy permissions persist across updates through stable app signing.
- Launches keep their environment and Spring profiles when started through the project's native tooling.
- Uptime resets after a launch restart and is kept while a task is restarting.
- Self-update builds use the configured shell.
- Services are named after their working directory project, Maven modules after their own `artifactId`, and registered submodules group under their superproject. Services without a project stay out of container groups.
- A launch profile can be deleted while it runs.
- Long service and group names stay within their cards and headers without shrinking icons, and the workspace list keeps its scroll position across re-renders.
- Slow service log loading no longer blocks the interface, and saving window geometry no longer runs on the event loop.
