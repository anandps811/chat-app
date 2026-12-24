import mongoose, { Schema, type Document } from "mongoose";

export interface IUser extends Document {
  name: string;
  bio?: string;
  email: string;
  mobileNumber: string;
  password: string;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true },
    bio: String,
    email: { type: String, required: true, unique: true },
    mobileNumber: { type: String, required: true, unique: true },
    password: { type: String, required: true, select: false },
  },
  { timestamps: true },
);

// Create text index for search functionality
userSchema.index({
  name: "text",
  email: "text",
  mobileNumber: "text",
});

export default mongoose.model<IUser>("User", userSchema);
