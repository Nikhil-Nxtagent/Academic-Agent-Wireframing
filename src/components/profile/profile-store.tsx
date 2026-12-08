import { createContext, useContext, useReducer, type ReactNode } from "react";
import {
  demoBasics,
  demoEducation,
  demoGoals,
  type Basics,
  type Education,
  type Goals,
} from "./schemas";

type ProfileState = {
  basics: Basics;
  education: Education;
  goals: Goals;
};

type Action =
  | { type: "setBasics"; value: Basics }
  | { type: "setEducation"; value: Education }
  | { type: "setGoals"; value: Goals };

const initial: ProfileState = {
  basics: demoBasics,
  education: demoEducation,
  goals: demoGoals,
};


function reducer(state: ProfileState, action: Action): ProfileState {
  switch (action.type) {
    case "setBasics":
      return { ...state, basics: action.value };
    case "setEducation":
      return { ...state, education: action.value };
    case "setGoals":
      return { ...state, goals: action.value };
  }
}

type Ctx = ProfileState & {
  setBasics: (v: Basics) => void;
  setEducation: (v: Education) => void;
  setGoals: (v: Goals) => void;
};

const ProfileCtx = createContext<Ctx | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const value: Ctx = {
    ...state,
    setBasics: (v) => dispatch({ type: "setBasics", value: v }),
    setEducation: (v) => dispatch({ type: "setEducation", value: v }),
    setGoals: (v) => dispatch({ type: "setGoals", value: v }),
  };
  return <ProfileCtx.Provider value={value}>{children}</ProfileCtx.Provider>;
}

export function useProfile() {
  const ctx = useContext(ProfileCtx);
  if (!ctx) throw new Error("useProfile must be used inside ProfileProvider");
  return ctx;
}
