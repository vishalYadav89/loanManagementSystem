import mongoose from "mongoose";
import  connectDB  from "../src/config/db.js";
import { Organization } from "../src/modules/organizations/organization.model.js";
import { tenantPlugin } from "../src/plugins/tenantPlugin.js";
import { runWithTenant } from "../src/utils/tenantContext.js";

const noteSchema = new mongoose.Schema({ text: String });
noteSchema.plugin(tenantPlugin);
const Note = mongoose.model("TenantTestNote", noteSchema);

const makeOrg = (name, email) =>
  Organization.create({
    name,
    type: "NBFC",
    email,
    phone: "9999999999",
    admin: { name: "Test Admin", phone: "9000000001" },
  });

await connectDB();

// Clean up leftovers from earlier failed runs
await Organization.deleteMany({ email: { $in: ["a@test.com", "b@test.com"] } });
await Note.deleteMany({}).setOptions({ skipTenant: true });

const orgA = await makeOrg("Test ABC Finance", "a@test.com");
const orgB = await makeOrg("Test XYZ Finance", "b@test.com");

await runWithTenant(orgA._id, async () => {
  await Note.create({ text: "ABC secret" });
});
await runWithTenant(orgB._id, async () => {
  await Note.create({ text: "XYZ secret" });
});

const aNotes = await runWithTenant(orgA._id, async () => await Note.find());
console.log("1. ABC sees:", aNotes.map((n) => n.text));

const bNotes = await runWithTenant(orgB._id, async () => await Note.find());
console.log("2. XYZ sees:", bNotes.map((n) => n.text));

try {
  await Note.find();
} catch (e) {
  console.log("3. No context ->", e.message);
}

try {
  await runWithTenant(orgA._id, async () => {
    await new Note({ text: "sneaky", organizationId: orgB._id }).save();
  });
} catch (e) {
  console.log("4. Cross-tenant write ->", e.message);
}

const all = await Note.find().setOptions({ skipTenant: true });
console.log("5. Super Admin sees:", all.length, "notes");

await Note.deleteMany({}).setOptions({ skipTenant: true });
await Organization.deleteMany({ email: { $in: ["a@test.com", "b@test.com"] } });
await mongoose.disconnect();