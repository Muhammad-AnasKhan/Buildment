A copy of Community Cloud's labs SDK (`sdk/labs-js/src` in the Community Cloud repository, commit `d397637`), kept here until the SDK is published as `@community-cloud/labs`. Then this folder is replaced by the package.

Two things differ from the original:

- Relative imports end in `.js`, as this server's NodeNext setup needs.
- `client.ts` does not try again after `no_capacity`, so a learner hears at once that no lab machine has room.

To update the copy, copy the files again and make both changes.
