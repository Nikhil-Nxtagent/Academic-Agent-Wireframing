import { ProfileFormDialog } from "./profile-form-dialog";
import { basicsSchema, type Basics } from "./schemas";
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  value: Basics;
  onSave: (v: Basics) => void;
};

export function BasicsDialog({ open, onOpenChange, value, onSave }: Props) {
  return (
    <ProfileFormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Basic details"
      description="Tell us who you are and where you study."
      schema={basicsSchema}
      defaultValues={value}
      onSubmit={onSave}
    >
      {(form) => (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField control={form.control} name="fullName" render={({ field }) => (
            <FormItem><FormLabel>Full name</FormLabel><FormControl><Input {...field} placeholder="Manasa Penumetcha" /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="preferredName" render={({ field }) => (
            <FormItem><FormLabel>Preferred name</FormLabel><FormControl><Input {...field} placeholder="Manasa" /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="email" render={({ field }) => (
            <FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" {...field} placeholder="you@univ.edu" /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="phone" render={({ field }) => (
            <FormItem><FormLabel>Phone</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="dob" render={({ field }) => (
            <FormItem><FormLabel>Date of birth</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="gender" render={({ field }) => (
            <FormItem><FormLabel>Gender</FormLabel><FormControl><Input {...field} placeholder="—" /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="university" render={({ field }) => (
            <FormItem className="sm:col-span-2"><FormLabel>University</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="program" render={({ field }) => (
            <FormItem><FormLabel>Program / Major</FormLabel><FormControl><Input {...field} placeholder="BTech CSE" /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="year" render={({ field }) => (
            <FormItem><FormLabel>Current year</FormLabel><FormControl><Input {...field} placeholder="3" /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="graduation" render={({ field }) => (
            <FormItem><FormLabel>Expected graduation</FormLabel><FormControl><Input {...field} placeholder="2027" /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="photoUrl" render={({ field }) => (
            <FormItem><FormLabel>Photo URL</FormLabel><FormControl><Input {...field} placeholder="https://…" /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="city" render={({ field }) => (
            <FormItem><FormLabel>City</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="country" render={({ field }) => (
            <FormItem><FormLabel>Country</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
          )} />
        </div>
      )}
    </ProfileFormDialog>
  );
}
