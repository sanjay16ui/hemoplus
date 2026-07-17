-- HemoPulse — additive migration: fixes a real bug found while verifying
-- the Donation QR Confirmation feature.
--
-- banks had no UPDATE policy, so confirmDonationToken's attempt to reset
-- confidence to 'verified' after a confirmed donation was silently blocked
-- by RLS (no error, just 0 rows affected — same class of bug as the earlier
-- missing `requests` update policy). This adds the missing policy only;
-- it does not touch any data or any other table's permissions.

create policy "public update banks" on banks for update using (true);
