// Turns thunkle-check's JSON into GitHub annotations, a job summary and step
// outputs, then fails the step when findings reach the chosen level.
import fs from "node:fs"
import path from "node:path"

const LEVELS = ["low", "medium", "high"]
const ANNOTATION = { high: "error", medium: "warning", low: "notice" }

const failOn = (process.env.TC_FAIL_ON || "high").trim().toLowerCase()
if (![...LEVELS, "never"].includes(failOn)) {
    console.log(`::error title=Supabase RLS and Key Check::fail-on takes high, medium, low or never, not "${escapeData(failOn)}"`)
    process.exit(2)
}

const results = JSON.parse(fs.readFileSync(process.env.TC_RESULTS, "utf8"))
const findings = results.findings ?? []
const workspace = process.env.GITHUB_WORKSPACE || process.cwd()
const root = path.resolve(workspace, process.env.TC_PATH || ".")

/** Path from the repository root, with forward slashes, so annotations land on the diff. */
function repoPath(file) {
    return path.relative(workspace, path.resolve(root, file)).split(path.sep).join("/")
}

// Workflow command escaping, as in @actions/core.
function escapeData(s) {
    return String(s).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A")
}
function escapeProperty(s) {
    return escapeData(s).replace(/:/g, "%3A").replace(/,/g, "%2C")
}

const counts = { high: 0, medium: 0, low: 0 }
for (const f of findings) {
    counts[f.severity] = (counts[f.severity] ?? 0) + 1
    const props = [
        `file=${escapeProperty(repoPath(f.file))}`,
        `line=${f.line}`,
        `col=${f.column}`,
        `title=${escapeProperty(`${f.title} (${f.ruleId})`)}`,
    ].join(",")
    const message = f.fix ? `${f.detail}\nFix: ${f.fix}` : f.detail
    console.log(`::${ANNOTATION[f.severity] ?? "warning"} ${props}::${escapeData(message)}`)
}

const total = findings.length
const sentence = `${total} finding${total === 1 ? "" : "s"}: ${counts.high} high, ${counts.medium} medium, ${counts.low} low. Checked ${results.filesChecked} files (${results.sqlFiles} SQL).`
console.log(sentence)

if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(
        process.env.GITHUB_OUTPUT,
        `findings=${total}\nhigh=${counts.high}\nmedium=${counts.medium}\nlow=${counts.low}\n`,
    )
}

if (process.env.GITHUB_STEP_SUMMARY) {
    const cell = (s) => String(s).replace(/\|/g, "\\|").replace(/\r?\n/g, " ")
    const order = (f) => -LEVELS.indexOf(f.severity)
    const rows = [...findings]
        .sort((a, b) => order(a) - order(b) || a.file.localeCompare(b.file) || a.line - b.line)
        .map((f) => `| ${cell(f.severity)} | \`${cell(f.ruleId)}\` | \`${cell(repoPath(f.file))}:${f.line}\` | ${cell(f.title)} |`)
    const summary = [
        "## Supabase RLS and Key Check",
        "",
        sentence,
        "",
        ...(rows.length ? ["| Severity | Rule | Where | Finding |", "|---|---|---|---|", ...rows, ""] : []),
        "These are static checks of your files. A clean result means none of these mistakes is in them, not that the app is secure.",
        "",
    ].join("\n")
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary)
}

if (failOn !== "never") {
    const threshold = LEVELS.indexOf(failOn)
    const blocking = findings.filter((f) => LEVELS.indexOf(f.severity) >= threshold).length
    if (blocking > 0) {
        console.log(`::error title=Supabase RLS and Key Check::${blocking} finding${blocking === 1 ? "" : "s"} at ${failOn} or above.`)
        process.exit(1)
    }
}
