import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../../firebaseConfig";
import { Loader, Message } from "../Layout/ui";

function Logout() {
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    signOut(auth).then(
      () => navigate("/", { replace: true }),
      () => setFailed(true)
    );
  }, [navigate]);

  return failed ? (
    <div className="content">
      <Message>Одјава није успела. Освежите страницу.</Message>
    </div>
  ) : (
    <Loader />
  );
}

export default Logout;
