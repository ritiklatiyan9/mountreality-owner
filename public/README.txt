Drop the two email banner images here, exact filenames:

  reg.png   — "Thanks for registering" banner
  plan.png  — "Thanks for subscribing" banner

The Backend's mailer (Backend/src/utils/mailer.js) reads them straight from
this folder for the registration/purchase emails. No code changes needed
once they're here — emails currently send without the image and log a
warning until the files exist.
