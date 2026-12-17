import java.io.File
import org.gradle.api.DefaultTask
import org.gradle.api.GradleException
import org.gradle.api.tasks.Input
import org.gradle.api.tasks.TaskAction
import javax.inject.Inject
import org.gradle.process.ExecOperations

abstract class BuildTask : DefaultTask() {
    @get:Inject
    abstract val execOperations: ExecOperations

    @Input
    var rootDirRel: String? = null
    @Input
    var projectDir: String? = null
    @Input
    var target: String? = null
    @Input
    var release: Boolean? = null

    @TaskAction
    fun build() {
        val rootDirRel = rootDirRel ?: throw GradleException("rootDirRel cannot be null")
        val target = target ?: throw GradleException("target cannot be null")
        val release = release ?: throw GradleException("release cannot be null")

        val triple = when (target) {
            "aarch64" -> "aarch64-linux-android"
            "armv7" -> "armv7-linux-androideabi"
            "i686" -> "i686-linux-android"
            "x86_64" -> "x86_64-linux-android"
            else -> throw GradleException("Unknown target: $target")
        }
        val abi = when (target) {
            "aarch64" -> "arm64-v8a"
            "armv7" -> "armeabi-v7a"
            "i686" -> "x86"
            "x86_64" -> "x86_64"
            else -> throw GradleException("Unknown target: $target")
        }

        val rootDir = File(project.rootProject.projectDir, rootDirRel).canonicalFile

        execOperations.exec {
            workingDir(rootDir)
            executable("cargo")
            val argsList = mutableListOf("build", "--target", triple)
            if (release) {
                argsList.add("--release")
            }
            args(argsList)
        }.assertNormalExitValue()

        val profileDir = if (release) "release" else "debug"
        val soFile = File(rootDir, "target/$triple/$profileDir/libfynexo.so")
        if (!soFile.exists()) {
            throw GradleException("Compiled library not found at: ${soFile.absolutePath}")
        }
        val destDir = File(project.projectDir, "src/main/jniLibs/$abi")
        destDir.mkdirs()
        val destFile = File(destDir, "libfynexo.so")
        if (destFile.exists()) {
            destFile.delete()
        }
        soFile.copyTo(destFile, overwrite = true)
    }
}
