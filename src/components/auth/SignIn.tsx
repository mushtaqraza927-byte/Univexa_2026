import React from 'react';
import { AuthFlow } from './AuthFlow';

export const SignIn: React.FC = () => {
  return <AuthFlow mode="login" />;
};

export default SignIn;
