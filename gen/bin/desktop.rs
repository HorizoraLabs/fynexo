
fn main() {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    fynexo::main();
}
