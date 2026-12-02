import asyncio
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(ROOT, "backend"))
sys.path.insert(0, ROOT)

from app.sandbox.runner import E2BSandboxRunner


async def main():
    runner = E2BSandboxRunner()
    print(">> 1. Testing CLEAN scaffold build in live E2B microVM...")
    clean_res = await runner.execute_build({})
    print(f"   Success: {clean_res.success} | tsc={clean_res.tsc_passed} | build={clean_res.build_passed}")

    print("\n>> 2. Testing DELIBERATE TypeScript error capture in live E2B microVM...")
    broken_files = {
        "src/App.tsx": "export default function App() { const x: number = 'wrong'; return <div>{x}</div>; }"
    }
    fail_res = await runner.execute_build(broken_files)
    print(f"   Success: {fail_res.success} | exit={fail_res.exit_code} | failing_files={fail_res.failing_files}")


if __name__ == "__main__":
    asyncio.run(main())