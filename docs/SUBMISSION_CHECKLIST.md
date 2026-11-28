# Final submission checklist

Date: 28 November 2026. Local release validation is recorded in the Phase 9 QA_REPORT.md addendum. Checked boxes must be backed by that run, not an inherited report.

## Required package

- [x] Root README.md, docker-compose.yml and blank optional .env.example.
- [x] Architecture, API/design documentation, QA report, progress record and agent instructions retained.
- [x] DEMO_GUIDE.md with exact sample, alternate outcomes and narration script; RELEASE_NOTES.md and this checklist.
- [x] Required synthetic demonstration audio/licensing retained; dependency license inventory included; no project license change.
- [x] Original production implementation exceeds ~300 lines: 16,064 nonblank lines, excluding generated/dependency/lock/test/documentation files.
- [x] Optional credentials do not enable live calling; all demo contacts have NULL phone numbers.

## Release validation

- [x] Final no-cache clean build, blank-key/.env-free startup and four healthy services on port 3000.
- [x] Frontend 0.0.0.0 binding proven via its container network address (host stays loopback for demo safety).
- [x] Backend suite/migration reversal/drift and frontend unit/type/build checks pass.
- [x] Judge browser flow, multilingual playback, explicit acknowledgement/dashboard, repeat/callback/no answer pass.
- [x] Independent database/audio markers and saved records survive container recreation; outage recovery passes.
- [x] Final Git worktree clean, all deliverables committed and original user volumes preserved.

## Publication and owner actions

- [x] Origin URL inspected: https://github.com/Shreyas-a-j/audire.git.
- [x] GitHub metadata verified public on audit date; no visibility change made.
- [ ] Publish and merge the final release into `main`. Remote main at inspection was f530b30028a764985542724ea8b6c3a1ebc9eee9 and lacks the local release; a normal clone currently does not select this tested candidate.
- [ ] Confirm exact final SHA and deliverables on GitHub after publishing, including the restored blank `.env.example`.
- [ ] Repeat README clone/start/demo from the published default branch, then submit repository URL + SHA.
- [ ] Confirm owner-selected licensing complies with hackathon terms. No project-wide license is selected; third-party notices do not license original code.
- [ ] If required by the contest, record/upload an actual demo video and add its real URL. Only a narration script is supplied here.

Suggested owner publication workflow after reviewing the final commit (not executed by this task):

```sh
git push -u origin codex/phase9-release
```

Open a pull request into `main`, review conflicts/diff, merge through the normal repository process, then confirm the published SHA and keyless startup. This task does not force-push or change default-branch protection/visibility.

Final judge startup after publication:

```sh
git clone https://github.com/Shreyas-a-j/audire.git
cd audire
docker compose up --build
```

Open http://localhost:3000 → Start Demo → follow DEMO_GUIDE.md. Leave API keys unset. Never run `down -v` as routine cleanup. Submit only after mandatory local validation and published-revision checks pass.
