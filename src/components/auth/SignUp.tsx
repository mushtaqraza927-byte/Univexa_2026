import React from 'react';
import { AuthFlow } from './AuthFlow';

export const SignUp: React.FC = () => {
  return <AuthFlow mode="login" />;
};

export default SignUp;
