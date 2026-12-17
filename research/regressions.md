# Proving that a regression can detect the defect

An exported test should distinguish a known-bad implementation from a healthy one. It also needs an independent expectation. Copying the observed buggy output into a snapshot would bless the original failure.

The generator stores workflow, conditions, viewport and seed, then asserts the run reached COMPLETED before comparing actual values against the scenario's explicit expectations. The engine closes the service and browser before the assertions in the generated file run.

For the session-timeout record 4b2f9c23 the second attempt reached Step 2 of 2 but the name was empty. The corrected record bf06f98f retained Orion. A test that checked only successful progression would miss the defect. The exported form spec checks both.

The ten generated tests were executed against each implementation. All ten exposed application mismatches in buggy mode and all ten passed in corrected mode. This validates the catalog on one browser build. The specs still depend on the engine. An independent integration suite would be needed to validate a separate deployment.
