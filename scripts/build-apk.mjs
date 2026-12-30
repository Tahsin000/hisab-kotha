// Builds a signed release APK into release/ and copies it to download/, where the README button points. Needs the Android SDK and Java 21.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

const windows = process.platform === 'win32'
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))

// android/local.properties may name both folders: sdk.dir and java.home
const local = existsSync('android/local.properties') ? readFileSync('android/local.properties', 'utf8') : ''
const setting = (key) => local.match(new RegExp(`^${key.replace('.', '\\.')}=(.+)$`, 'm'))?.[1].trim()
const java = setting('java.home') ?? process.env.JAVA_HOME
if (!java || !existsSync(join(java, 'bin'))) throw new Error('Java 21 not found. Set JAVA_HOME, or java.home in android/local.properties')

const env = { ...process.env, JAVA_HOME: resolve(java) }
if (setting('sdk.dir')) env.ANDROID_HOME = resolve(setting('sdk.dir'))
const run = (command, args, cwd = '.') => execFileSync(command, args, { cwd, env, stdio: 'inherit', shell: windows })

run('npm', ['run', 'build'])
run('npx', ['cap', 'sync', 'android'])
run(windows ? '.\\gradlew.bat' : './gradlew', ['assembleRelease', '--console=plain', '-q'], 'android')

const built = 'android/app/build/outputs/apk/release/app-release.apk'
if (!existsSync(built)) throw new Error('No signed APK was made. The signing key is missing, see CONTRIBUTING.md')
mkdirSync('release', { recursive: true })
const out = `release/hisab-kotha-${version}.apk`
copyFileSync(built, out)
mkdirSync('download', { recursive: true })
copyFileSync(built, 'download/hisab-kotha.apk')
console.log(`${out} (${(statSync(out).size / 1e6).toFixed(1)} MB)`)
