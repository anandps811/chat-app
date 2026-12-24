import { useState } from "react";
import { ScrollView, Text } from "react-native";
import { Action, Field, s } from "./ui";
import { inbox, useInbox } from "./store";
import type { User } from "../shared/contracts";

export function Auth() {
  const { busy } = useInbox();
  const [signup, toggle] = useState(false);
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [phone, setPhone] = useState(""),
    [password, setPassword] = useState("");
  const submit = () =>
    inbox.auth(
      signup,
      signup ? { name, email, mobileNumber: phone, password } : { emailOrPhone: email, password },
    );
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.pad, s.center]}>
      <Text style={s.brand}>Chatly</Text>
      <Text style={s.title}>{signup ? "Create your account" : "Welcome back"}</Text>
      {signup && (
        <>
          <Field
            label="Name"
            value={name}
            onChangeText={setName}
            maxLength={100}
            autoComplete="name"
          />
          <Field
            label="Phone number"
            placeholder="10 digits"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
            maxLength={10}
          />
        </>
      )}
      <Field
        label={signup ? "Email" : "Email or phone number"}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        autoComplete={signup ? "email" : "username"}
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete={signup ? "new-password" : "current-password"}
        onSubmitEditing={submit}
      />
      {signup && (
        <Text style={s.muted}>
          Use at least 8 characters with uppercase and lowercase letters, a number and a symbol.
        </Text>
      )}
      <Action
        label={signup ? "Create account" : "Sign in"}
        primary
        press={submit}
        disabled={busy || !password || !email || (signup && (!name || !phone))}
      />
      <Action
        label={signup ? "Already registered? Sign in" : "Create an account"}
        disabled={busy}
        press={() => {
          toggle(!signup);
          setPassword("");
          inbox.clear();
        }}
      />
    </ScrollView>
  );
}
export function Profile({ user, close }: { user: User; close: () => void }) {
  const { busy } = useInbox();
  const [name, setName] = useState(user.name),
    [bio, setBio] = useState(user.bio);
  return (
    <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Profile</Text>
      <Text style={s.muted}>{user.email}</Text>
      <Field label="Name" value={name} onChangeText={setName} maxLength={100} />
      <Field label="About me" value={bio} onChangeText={setBio} multiline maxLength={500} />
      <Action
        primary
        label="Save changes"
        disabled={busy}
        press={async () => {
          if (await inbox.profile(name, bio)) close();
        }}
      />
      <Action label="Cancel" press={close} />
      <Action label="Sign out" disabled={busy} press={inbox.logout} />
    </ScrollView>
  );
}
