#!/usr/bin/env bash
# Mark tasks done in tasks.md: scripts/mark-task.sh T001 T002 ...
f=specs/001-topic-resources-contribution/tasks.md
for id in "$@"; do sed -i "s/^- \[ \] $id /- [X] $id /" "$f"; grep -q "^- \[X\] $id " "$f" || echo "not found: $id"; done
